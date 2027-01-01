"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminTeamSection } from "@/components/admin/admin-sections";

export default function AdminEmployeesPage() {
  const router = useRouter();
  const {
    session,
    demoState,
    addTeamMember,
    changeUserRole,
    toggleUserStatus,
    updateUserDistributors,
  } = useAdminContext();

  const [newName, setNewName] = useState("");
  const [newEmployeeCode, setNewEmployeeCode] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDistributor, setNewDistributor] = useState("");
  const [newAssignedDistributors, setNewAssignedDistributors] = useState<string[]>([]);
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"employee" | "admin" | "manager">("employee");
  const [newTerritory, setNewTerritory] = useState("");
  const [teamError, setTeamError] = useState<string | null>(null);

  if (!demoState || !session) return null;

  const handleAddTeamMember = async (e: React.FormEvent): Promise<boolean> => {
    e.preventDefault();
    setTeamError(null);
    if (newName.trim().length < 2) {
      setTeamError("Enter the team member's full name.");
      return false;
    }
    if (!newEmail.includes("@")) {
      setTeamError("Enter a valid email address.");
      return false;
    }
    if (newPassword && newPassword.length < 8) {
      setTeamError("Password must be at least 8 characters (or leave blank for OTP-only).");
      return false;
    }
    const trimmedCode = newEmployeeCode.trim();
    if (trimmedCode) {
      const duplicate = demoState.users.find(
        (u) => (u.employeeCode ?? "").trim().toLowerCase() === trimmedCode.toLowerCase(),
      );
      if (duplicate) {
        setTeamError(`Employee ID "${trimmedCode}" is already assigned to ${duplicate.name}.`);
        return false;
      }
    }
    const primaryDistributor = newAssignedDistributors[0] ?? newDistributor.trim();
    const res = await addTeamMember({
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      territoryLabel: newTerritory.trim() || "Assigned Zone",
      ...(trimmedCode ? { employeeCode: trimmedCode } : {}),
      ...(newPhone.trim() ? { phone: newPhone.trim() } : {}),
      ...(primaryDistributor ? { assignedDistributor: primaryDistributor } : {}),
      ...(newAssignedDistributors.length > 0
        ? { assignedDistributors: newAssignedDistributors }
        : {}),
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (!res.ok) {
      setTeamError(res.message);
      return false;
    }
    setNewName("");
    setNewEmployeeCode("");
    setNewEmail("");
    setNewPhone("");
    setNewDistributor("");
    setNewAssignedDistributors([]);
    setNewPassword("");
    setNewRole("employee");
    setNewTerritory("");
    return true;
  };

  return (
    <AdminTeamSection
      demoState={demoState}
      currentUserId={session.user.id}
      newName={newName}
      newEmployeeCode={newEmployeeCode}
      newEmail={newEmail}
      newPhone={newPhone}
      newDistributor={newDistributor}
      newAssignedDistributors={newAssignedDistributors}
      newPassword={newPassword}
      newRole={newRole}
      newTerritory={newTerritory}
      teamError={teamError}
      onNewNameChange={setNewName}
      onNewEmployeeCodeChange={setNewEmployeeCode}
      onNewEmailChange={setNewEmail}
      onNewPhoneChange={setNewPhone}
      onNewDistributorChange={setNewDistributor}
      onNewAssignedDistributorsChange={setNewAssignedDistributors}
      onNewPasswordChange={setNewPassword}
      onNewRoleChange={setNewRole}
      onNewTerritoryChange={setNewTerritory}
      onAddTeamMember={handleAddTeamMember}
      onChangeUserRole={changeUserRole}
      onToggleUserStatus={toggleUserStatus}
      onUpdateUserDistributors={updateUserDistributors}
      onViewLocation={(userId) => router.push(`/admin/gps?employee=${encodeURIComponent(userId)}`)}
    />
  );
}
