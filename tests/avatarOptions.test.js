import test from "node:test";
import assert from "node:assert/strict";
import { AVATAR_OPTIONS, isAllowedReplica } from "../base44/shared/avatarOptions.js";

test("there are four avatars with unique ids and names", () => {
  assert.equal(AVATAR_OPTIONS.length, 4);
  assert.equal(new Set(AVATAR_OPTIONS.map((o) => o.replica_id)).size, 4);
  assert.equal(new Set(AVATAR_OPTIONS.map((o) => o.name)).size, 4);
});

test("every listed id is allowed", () => {
  for (const option of AVATAR_OPTIONS) assert.equal(isAllowedReplica(option.replica_id), true);
});

test("unknown, empty and non-string ids are rejected", () => {
  for (const value of ["r_unknown", "", undefined, null, 42, {}, ["rc8992fe8e8e"]]) {
    assert.equal(isAllowedReplica(value), false);
  }
});
