import test from "node:test";
import assert from "node:assert/strict";
import { pickCanonicalDelivery } from "../base44/shared/deliveries.js";

test("empty or missing input gives null", () => {
  assert.equal(pickCanonicalDelivery([]), null);
  assert.equal(pickCanonicalDelivery(undefined), null);
});

test("a single row is canonical", () => {
  assert.equal(pickCanonicalDelivery([{ id: "a", created_date: "2026-12-15T10:00:00Z" }]).id, "a");
});

test("the earliest created_date wins whatever the input order", () => {
  const rows = [
    { id: "a", created_date: "2026-12-15T10:00:02Z" },
    { id: "b", created_date: "2026-12-15T10:00:01Z" },
    { id: "c", created_date: "2026-12-15T10:00:03Z" },
  ];
  assert.equal(pickCanonicalDelivery(rows).id, "b");
  assert.equal(pickCanonicalDelivery([...rows].reverse()).id, "b");
});

test("a tie on created_date goes to the smallest id", () => {
  const at = "2026-12-15T10:00:00Z";
  assert.equal(pickCanonicalDelivery([{ id: "b", created_date: at }, { id: "a", created_date: at }]).id, "a");
});

test("rows without an id are ignored", () => {
  const rows = [{ created_date: "2026-12-15T09:00:00Z" }, { id: "", created_date: "2026-12-15T09:00:00Z" }, { id: "z", created_date: "2026-12-15T10:00:00Z" }];
  assert.equal(pickCanonicalDelivery(rows).id, "z");
  assert.equal(pickCanonicalDelivery([{ created_date: "2026-12-15T09:00:00Z" }]), null);
});
