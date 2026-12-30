import { test } from "node:test";
import assert from "node:assert/strict";
import { combine, Collision } from "../src/services/cloud";
import { names, type State } from "../src/types/database";
const setup = () =>
  ({
    ...Object.fromEntries(names.map((n) => [n, []])),
    notes: [
      { id: "1", body: "א" },
      { id: "2", body: "ב" },
    ],
  }) as unknown as State;
test("offline and remote writes on different rows survive", () => {
  const local = setup(),
    remote = setup();
  local.notes[0].body = "local";
  remote.notes[1].body = "remote";
  assert.deepEqual(
    combine(setup(), local, remote).notes.map((n) => n.body),
    ["local", "remote"],
  );
  local.notes.shift();
  assert.equal(combine(setup(), local, remote).notes.length, 1);
});
test("simultaneous edit or deletion stops sync without overwriting", () => {
  const local = setup(),
    remote = setup();
  local.notes[0].body = "local";
  remote.notes[0].body = "remote";
  assert.throws(() => combine(setup(), local, remote), Collision);
  local.notes.shift();
  assert.throws(() => combine(setup(), local, remote), Collision);
  assert.equal(remote.notes[0].body, "remote");
});
