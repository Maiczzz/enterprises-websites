import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { extraAmount } from '../public/js/price.js';
import { openStore, prepare } from '../src/bookings.js';
import { extras, site } from '../src/config.js';
import { addDays, recurring, today } from '../src/dates.js';

const day = (n) => addDays(today(site.timezone), n);
const request = (over = {}) => ({
  checkIn: day(10), checkOut: day(13), guests: 2, rooms: ['premium'], extras: {},
  name: 'Anna Test', email: 'anna@example.com', phone: '+39 333 0000000', lang: 'en', ...over,
});
const fails = (code) => (e) => e.code === code;

let store;
beforeEach(() => { store = openStore(':memory:'); });

test('prices rooms per night and the masterclass per person', () => {
  const classDay = recurring(extras.masterclass, day(1), day(60))[0];
  const p = prepare(request({
    checkIn: classDay, checkOut: addDays(classDay, 2), guests: 4, rooms: ['premium', 'standard-1'],
    extras: { masterclass: { date: classDay, people: 3 } },
  }));
  assert.equal(p.total, 2 * (11900 + 8900) + 3 * 7000);
});

test('prices breakfast per person per day, the cooked barbecue per person, rentals per day', () => {
  const p = prepare(request({ extras: {
    breakfast: true, barbecue: { date: day(10), people: 2 },
    car: { from: day(10), days: 4, quantity: 1 }, sup: { from: day(11), days: 1, quantity: 1 },
  } }));
  assert.equal(p.total, 3 * 11900 + 2 * 3 * 1500 + 2 * 5000 + 4 * 3000 + 4000);
});

test('the airport transfer comes only with the car, at one price for the booking', () => {
  const car = { from: day(10), days: 2, quantity: 1 };
  const both = prepare(request({ extras: { car, transfer: true } }));
  assert.deepEqual(both.extras.transfer, { roundTrip: true });
  assert.equal(both.total - prepare(request({ extras: { car } })).total, 10000);
  assert.throws(() => prepare(request({ extras: { transfer: true } })), fails('extras'));
});

test('an extra without a price gives null, not zero', () => {
  assert.equal(extraAmount({ price: null }, { people: 2 }), null);
});

test('one car cannot be rented twice on the same day, and a refusal books nothing', () => {
  const car = (from, days) => ({ car: { from: day(from), days, quantity: 1 } });
  const { booking } = store.book(request({ extras: car(10, 2) }));
  const second = (from, days) => () => store.book(request({ rooms: ['standard-1'], extras: car(from, days) }));
  assert.throws(second(11, 2), fails('rented'));
  assert.deepEqual(store.takenNights(day(0), day(30))['standard-1'], []);
  assert.ok(second(12, 2)().isNew);
  assert.deepEqual(Object.keys(store.rentedOut(day(0), day(30)).car), [day(10), day(11), day(12), day(13)]);
  store.cancel(booking.id);
  assert.deepEqual(Object.keys(store.rentedOut(day(0), day(30)).car), [day(12), day(13)]);
});

test('rentals must fit inside the stay', () => {
  for (const car of [{ from: day(9), days: 1, quantity: 1 }, { from: day(13), days: 2, quantity: 1 }, { from: day(10), days: 0, quantity: 1 }, { from: day(10), days: 1, quantity: 9 }])
    assert.throws(() => prepare(request({ extras: { car } })), fails('extras'));
});

test('a booked room cannot be booked again on overlapping nights', () => {
  store.book(request());
  for (const [a, b] of [[10, 13], [9, 11], [12, 15], [11, 12], [8, 20]])
    assert.throws(() => store.book(request({ checkIn: day(a), checkOut: day(b) })), fails('taken'));
});

test('one guest can arrive the day another leaves', () => {
  store.book(request());
  assert.ok(store.book(request({ checkIn: day(13), checkOut: day(14) })).isNew);
  assert.ok(store.book(request({ checkIn: day(9), checkOut: day(10) })).isNew);
});

test('each room is booked on its own', () => {
  assert.deepEqual(store.book(request({ rooms: ['standard-2'] })).booking.roomIds, ['standard-2']);
  assert.throws(() => store.book(request({ rooms: ['standard-2'] })), fails('taken'));
  assert.ok(store.book(request({ rooms: ['standard-1'] })).isNew);
});

test('if one of several rooms is taken, nothing is booked', () => {
  store.book(request());
  assert.throws(() => store.book(request({ rooms: ['standard-1', 'premium'] })), fails('taken'));
  assert.deepEqual(store.takenNights(day(0), day(30))['standard-1'], []);
});

test('sending the same request twice makes one booking', () => {
  const r = request({ rooms: ['standard-1'], requestId: 'abc' });
  const first = store.book(r), second = store.book(r);
  assert.equal(second.isNew, false);
  assert.equal(second.booking.code, first.booking.code);
  assert.deepEqual(store.takenNights(day(0), day(30))['standard-1'].length, 3);
});

test('cancelling frees the nights', () => {
  const { booking } = store.book(request());
  assert.equal(store.cancel(booking.id), true);
  assert.equal(store.cancel(booking.id), false);
  assert.ok(store.book(request()).isNew);
});

test('the owner can block a room, but not over a booking', () => {
  store.block({ roomId: 'premium', checkIn: day(10), checkOut: day(12), note: 'phone' });
  assert.throws(() => store.book(request()), fails('taken'));
  store.book(request({ rooms: ['standard-1'] }));
  assert.throws(() => store.block({ roomId: 'standard-1', checkIn: day(12), checkOut: day(20) }), fails('taken'));
});

test('rejects bad requests', () => {
  const bad = {
    dates: [{ checkIn: day(0) }, { checkIn: day(-3) }, { checkOut: day(10) }, { checkIn: '2027-02-30' }, { checkOut: day(400) }, { checkOut: day(39) }],
    rooms: [{ rooms: [] }, { rooms: { premium: 1 } }, { rooms: ['premium', 'premium'] }, { rooms: ['attic'] }, { rooms: ['constructor'] }],
    guests: [{ guests: 3 }, { guests: 0 }, { guests: 1.5 }],
    extras: [{ extras: { barbecue: { date: day(13), people: 2 } } }, { extras: { barbecue: { date: day(10), people: 5 } } },
      { extras: { masterclass: { date: 'x', people: 1 } } }],
    name: [{ name: ' ' }], email: [{ email: 'nope' }, { email: 'a@b.c,d@e.f' }], phone: [{ phone: '12' }],
  };
  for (const [code, list] of Object.entries(bad))
    for (const over of list) assert.throws(() => prepare(request(over)), fails(code), `${code}: ${JSON.stringify(over)}`);
  assert.throws(() => prepare(undefined), fails('dates'));
});

test('the masterclass repeats every two weeks', () => {
  assert.deepEqual(recurring({ firstDate: '2027-01-09', everyDays: 14 }, '2027-01-10', '2027-02-20'),
    ['2027-01-23', '2027-02-06', '2027-02-20']);
  assert.deepEqual(recurring({ firstDate: '2027-01-09', everyDays: 14 }, '2026-12-01', '2027-01-09'), ['2027-01-09']);
});
