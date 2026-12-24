import { randomInt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { extraAmount } from '../public/js/price.js';
import { extras as extraConfig, rentals, roomById, rooms, roomTypes, rules, site } from './config.js';
import { languages } from './i18n/index.js';
import { addDays, daysBetween, isDate, nightsOf, recurring, today } from './dates.js';

/** A problem the guest can fix. `code` is translated in the browser. */
export class BookingError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const check = (ok, code) => {
  if (!ok) throw new BookingError(code);
};
const wholeNumber = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const oneLine = (v, max) => text(v, max).replace(/[\r\n\t]+/g, ' ');

/** Checks a request from the website and works out its price. Never trusts a price sent by the browser. */
export function prepare(input, now = today(site.timezone)) {
  const { checkIn, checkOut, guests } = input ?? {};
  check(isDate(checkIn) && isDate(checkOut), 'dates');
  const nights = daysBetween(checkIn, checkOut);
  check(nights >= 1 && nights <= rules.maxNights, 'dates');
  check(checkIn >= addDays(now, rules.minNoticeDays) && checkOut <= addDays(now, rules.horizonDays), 'dates');

  const chosen = input.rooms;
  check(Array.isArray(chosen) && chosen.length > 0 && new Set(chosen).size === chosen.length, 'rooms');
  check(chosen.every((id) => Object.hasOwn(roomById, id)), 'rooms');
  const roomIds = rooms.map((r) => r.id).filter((id) => chosen.includes(id));
  const beds = roomIds.reduce((sum, id) => sum + roomTypes[roomById[id].type].sleeps, 0);
  check(wholeNumber(guests, 1, beds), 'guests');

  const extras = {};
  if (input.extras?.breakfast === true) extras.breakfast = { people: guests, mornings: nights };
  const { barbecue, masterclass } = input.extras ?? {};
  if (barbecue) {
    check(isDate(barbecue.date) && barbecue.date >= checkIn && barbecue.date < checkOut, 'extras');
    check(wholeNumber(barbecue.people, 1, guests), 'extras');
    extras.barbecue = { date: barbecue.date, people: barbecue.people };
  }
  if (masterclass) {
    check(recurring(extraConfig.masterclass, checkIn, checkOut).includes(masterclass.date), 'extras');
    check(wholeNumber(masterclass.people, 1, guests), 'extras');
    extras.masterclass = { date: masterclass.date, time: extraConfig.masterclass.start, people: masterclass.people };
  }
  for (const item of rentals) {
    const r = input.extras?.[item];
    if (!r) continue;
    // Any day of the stay counts, including the day of departure.
    check(isDate(r.from) && r.from >= checkIn && wholeNumber(r.days, 1, nights + 1) && addDays(r.from, r.days - 1) <= checkOut, 'extras');
    check(wholeNumber(r.quantity, 1, extraConfig[item].units), 'extras');
    extras[item] = { from: r.from, days: r.days, quantity: r.quantity };
  }
  if (input.extras?.transfer) {
    check(extras.car, 'extras'); // the transfer is part of the car rental
    extras.transfer = { roundTrip: true };
  }

  const name = oneLine(input.name, 100);
  const email = oneLine(input.email, 200);
  const phone = oneLine(input.phone, 40);
  check(name.length >= 2, 'name');
  check(/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email), 'email');
  check(phone.replace(/\D/g, '').length >= 6, 'phone');

  return {
    checkIn, checkOut, nights, guests, roomIds, extras, name, email, phone,
    notes: text(input.notes, 1000),
    lang: languages.includes(input.lang) ? input.lang : 'en',
    requestId: oneLine(input.requestId, 64) || null,
    ...priceOf({ roomIds, nights, extras }),
  };
}

/** Total in cents, plus the extras whose price the owner has not set yet. */
export function priceOf({ roomIds, nights, extras }) {
  let total = 0;
  const unpriced = [];
  for (const id of roomIds) total += nights * roomTypes[roomById[id].type].price;
  for (const [name, x] of Object.entries(extras)) {
    const amount = extraAmount(extraConfig[name], x);
    if (amount === null) unpriced.push(name);
    else total += amount;
  }
  return { total, unpriced };
}

export function openStore(file) {
  const db = new DatabaseSync(file);
  // The primary key of `nights` is what makes a double booking impossible:
  // the database refuses a second row for the same room and night.
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      request_id TEXT UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled', 'blocked')),
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      room_ids TEXT NOT NULL,
      name TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS nights (
      room_id TEXT NOT NULL,
      date TEXT NOT NULL,
      booking_id INTEGER NOT NULL REFERENCES bookings(id),
      PRIMARY KEY (room_id, date)
    );
    CREATE TABLE IF NOT EXISTS rentals (
      booking_id INTEGER NOT NULL REFERENCES bookings(id),
      item TEXT NOT NULL,
      date TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      PRIMARY KEY (booking_id, item, date)
    );
  `);

  const q = {
    taken: db.prepare('SELECT room_id, date FROM nights WHERE date >= ? AND date < ?'),
    addBooking: db.prepare(`INSERT INTO bookings (code, request_id, status, check_in, check_out, room_ids, name, details, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    addNight: db.prepare('INSERT INTO nights (room_id, date, booking_id) VALUES (?, ?, ?)'),
    rented: db.prepare('SELECT item, date, SUM(quantity) AS n FROM rentals WHERE date >= ? AND date <= ? GROUP BY item, date'),
    addRental: db.prepare('INSERT INTO rentals (booking_id, item, date, quantity) VALUES (?, ?, ?, ?)'),
    freeRentals: db.prepare('DELETE FROM rentals WHERE booking_id = ?'),
    byRequest: db.prepare('SELECT * FROM bookings WHERE request_id = ?'),
    byId: db.prepare('SELECT * FROM bookings WHERE id = ?'),
    upcoming: db.prepare('SELECT * FROM bookings WHERE check_out >= ? ORDER BY check_in, id'),
    freeNights: db.prepare('DELETE FROM nights WHERE booking_id = ?'),
    cancel: db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ? AND status <> 'cancelled'"),
  };

  const toBooking = (row) => row && {
    ...JSON.parse(row.details),
    id: row.id, code: row.code, status: row.status, name: row.name, createdAt: row.created_at,
    checkIn: row.check_in, checkOut: row.check_out, roomIds: JSON.parse(row.room_ids),
  };

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  // No 0/O or 1/I, so a code can be read out over the phone.
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => 'DL-' + Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

  function insert({ status, checkIn, checkOut, roomIds, name, requestId = null, details = {} }) {
    const { lastInsertRowid: id } = q.addBooking.run(
      newCode(), requestId, status, checkIn, checkOut, JSON.stringify(roomIds), name, JSON.stringify(details), new Date().toISOString());
    for (const room of roomIds) for (const date of nightsOf(checkIn, checkOut)) q.addNight.run(room, date, id);
    return toBooking(q.byId.get(id));
  }

  /** { roomId: [nights already taken] } for from <= night < to */
  function takenNights(from, to) {
    const taken = Object.fromEntries(rooms.map((r) => [r.id, []]));
    for (const { room_id, date } of q.taken.all(from, to)) taken[room_id]?.push(date);
    return taken;
  }

  /** { item: { day: how many are rented out } } for from <= day <= to */
  function rentedOut(from, to) {
    const rented = Object.fromEntries(rentals.map((item) => [item, {}]));
    for (const { item, date, n } of q.rented.all(from, to)) if (rented[item]) rented[item][date] = n;
    return rented;
  }

  return {
    takenNights,
    rentedOut,

    /** Returns { booking, isNew }. Sending the same request twice returns the first booking. */
    book(input) {
      const { roomIds, requestId, name, checkIn, checkOut, ...details } = prepare(input);
      return transaction(() => {
        const earlier = requestId && toBooking(q.byRequest.get(requestId));
        if (earlier) return { booking: earlier, isNew: false };

        const taken = takenNights(checkIn, checkOut);
        if (roomIds.some((id) => taken[id].length)) throw new BookingError('taken', 409);
        const rented = rentedOut(checkIn, checkOut);
        const rentalDays = rentals.filter((item) => details.extras[item]).flatMap((item) => {
          const { from, days, quantity } = details.extras[item];
          return nightsOf(from, addDays(from, days)).map((date) => ({ item, date, quantity }));
        });
        for (const { item, date, quantity } of rentalDays) {
          if ((rented[item][date] ?? 0) + quantity > extraConfig[item].units) throw new BookingError('rented', 409);
        }
        const booking = insert({ status: 'confirmed', checkIn, checkOut, roomIds, name, requestId, details });
        for (const { item, date, quantity } of rentalDays) q.addRental.run(booking.id, item, date, quantity);
        return { booking, isNew: true };
      });
    },

    /** The owner closes a room, e.g. for a booking taken by phone or for maintenance. */
    block({ roomId, checkIn, checkOut, note }) {
      check(rooms.some((r) => r.id === roomId), 'rooms');
      check(isDate(checkIn) && isDate(checkOut) && checkIn < checkOut && daysBetween(checkIn, checkOut) <= 400, 'dates');
      return transaction(() => {
        if (takenNights(checkIn, checkOut)[roomId].length) throw new BookingError('taken', 409);
        return insert({ status: 'blocked', checkIn, checkOut, roomIds: [roomId], name: oneLine(note, 100) });
      });
    },

    /** Cancels a booking or block and frees its nights and rentals. */
    cancel: (id) => transaction(() => {
      q.freeNights.run(id);
      q.freeRentals.run(id);
      return q.cancel.run(id).changes > 0;
    }),

    upcoming: (from) => q.upcoming.all(from).map(toBooking),
    close: () => db.close(),
  };
}
