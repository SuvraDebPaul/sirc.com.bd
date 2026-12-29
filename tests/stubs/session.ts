// tests/stubs/session.ts
// Who is signed in during a test. Change `who` to try something as staff.

export const who = { id: "", name: "Test", role: "ADMIN", email: "" };

export const requireStaff = async () => ({ ...who });
export const getCurrentStaff = requireStaff;
export const getStaffBadge = requireStaff;

export async function requireAdmin() {
  if (who.role !== "ADMIN") throw new Error("NOT ADMIN");
  return { ...who };
}

export const deleteOtherSessions = async () => {};
export const listDevices = async () => [];
