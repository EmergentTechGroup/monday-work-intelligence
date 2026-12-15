export const AVATAR_OPTIONS = [
  { replica_id: "rc8992fe8e8e", name: "Brooke" },
  { replica_id: "r8495a788aa1", name: "Lee" },
  { replica_id: "r4b03c679d42", name: "Joyce" },
  { replica_id: "r8fbdfb197a8", name: "Audrey" },
];

export function isAllowedReplica(id) {
  return AVATAR_OPTIONS.some((option) => option.replica_id === id);
}
