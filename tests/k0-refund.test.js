const assert = require("node:assert/strict");
const fixtures = require("./k0_refund_fixtures.json");

for (const [label, core] of [
  ["root", require("../core.js")],
  ["dev", require("../dev/core.js")],
]) {
  function settle(fixture, lines, refundBoats = fixture.observedArchiveRefundBoats) {
    const finish = fixture.statuses.filter(item => /^0[1-6]$/.test(item.status))
      .map(item => ({ position: Number(item.status), boatNumber: item.boatNumber }));
    const winner = finish.slice(0, 3).map(item => item.boatNumber).join("-");
    const record = {
      raceDate: "2026-12-28", venueCode: fixture.venueCode, raceNo: fixture.raceNo,
      settled: false, lines,
    };
    const dataset = { date: record.raceDate, venues: [{
      code: record.venueCode, races: [{ number: record.raceNo, result: {
        finish, statuses: fixture.statuses, refundBoats, payoutStatus: "paid",
        sanrensho: [{ combination: winner, payout: 1000 }],
      } }],
    }] };
    const settlement = core.settleRecord(record, dataset);
    assert.equal(settlement.changed, true);
    // Already-settled records are not replayed or credited twice.
    assert.equal(core.settleRecord(record, dataset).payoutAdded, 0);
    return record;
  }
  for (const fixture of fixtures) {
    const scratched = fixture.refundBoats[0];
    const other = fixture.statuses.filter(item => item.boatNumber !== scratched);
    const line = { combo: [scratched, other[0].boatNumber, other[1].boatNumber], stake: 100 };
    const record = settle(fixture, [line]);
    assert.equal(record.status, "refunded", label + " " + fixture.officialUrl);
    assert.equal(record.refundC, 100);
    assert.equal(record.payoutC, 100);
    const winner = other.slice(0, 3).map(item => item.boatNumber);
    assert.equal(settle(fixture, [{ combo: winner, stake: 100 }]).payoutC, 1000);
    assert.equal(settle(fixture, [line, { combo: winner, stake: 100 }]).payoutC, 1100);
  }
  const mixed = {
    venueCode: "12", raceNo: 1, observedArchiveRefundBoats: [6],
    statuses: [{ boatNumber: 1, status: "01" }, { boatNumber: 2, status: "02" },
      { boatNumber: 3, status: "03" }, { boatNumber: 4, status: "K0" },
      { boatNumber: 5, status: "K1" }, { boatNumber: 6, status: "F" }],
  };
  const line = (boat) => ({ combo: [boat, 1, 2], stake: 100 });
  const combined = settle(mixed, [line(4), line(5), line(6)]);
  assert.equal(combined.refundC, 200);
  assert.equal(combined.payoutC, 200);
  assert.equal(settle(mixed, [line(5)], []).refundC, 0);
  assert.equal(settle(mixed, [line(4)], [4]).refundC, 100);
}
console.log("K0 refund regression passed (root/dev)");
