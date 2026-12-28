"use client";
// All accounts, with a window to manage one of them.
import { useState } from "react";
import type { AdminUser } from "@/lib/types";
import { Button, Dialog, Field, fieldError, FormError, Select } from "../ui";
import { day, Listing, PageHead, readForm, RowButton, SearchBox, useSave } from "./parts";

/** The page with all users. */
export function Users() {
  const [search, setSearch] = useState("");
  // the user whose window is open
  const [user, setUser] = useState<AdminUser | null>(null);
  return (
    <>
      <PageHead title="Users" />
      <div className="mb-4 flex">
        <SearchBox label="Search name or email" onSearch={setSearch} />
      </div>
      <Listing<AdminUser>
        path="/admin/users"
        filter={search && `q=${encodeURIComponent(search)}`}
        empty="No user matches this search."
        head={["User", "Plan", "Role", "Target", "Exams", "Joined", "Last login", ""]}
        row={(u) => (
          <tr key={u.id}>
            <td className="min-w-48">
              {u.name}
              <span className="block text-sm text-soft">{u.email}</span>
              {u.status === "suspended" && <span className="font-semibold text-bad">Suspended</span>}
            </td>
            <td className="min-w-32">{u.pro_until ? `Pro until ${day(u.pro_until)}` : "Free"}</td>
            <td>{u.role}</td>
            <td className="tabular-nums">{u.target_bcs}</td>
            <td className="tabular-nums">{u.attempts}</td>
            <td className="whitespace-nowrap">{day(u.created_at)}</td>
            <td className="whitespace-nowrap">{day(u.last_login_at)}</td>
            <td>
              <RowButton onClick={() => setUser(u)}>Manage</RowButton>
            </td>
          </tr>
        )}
      />
      {user && <Manage user={user} onClose={() => setUser(null)} />}
    </>
  );
}

/** Role, status and free Pro days of one person. */
function Manage({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  // two forms with one request each: access rights, and Pro days
  const access = useSave(onClose);
  const grant = useSave(onClose);
  return (
    <Dialog title={user.name} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          const f = readForm(e);
          access.mutate({ path: `/admin/users/${user.id}`, method: "PATCH", body: { role: f.role, status: f.status } });
        }}
      >
        <Select label="Role" name="role" defaultValue={user.role} hint="Editors manage questions. Admins manage everything.">
          <option value="learner">Learner</option>
          <option value="editor">Editor</option>
          <option value="admin">Admin</option>
        </Select>
        <Select label="Status" name="status" defaultValue={user.status} hint="A suspended user is logged out and cannot log in.">
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </Select>
        <FormError error={access.error} />
        <Button type="submit" busy={access.isPending}>
          Save access
        </Button>
      </form>
      <form
        className="mt-6 grid gap-4 border-t-3 border-edge pt-5"
        onSubmit={(e) => {
          const f = readForm(e);
          grant.mutate({ path: `/admin/users/${user.id}/grant`, method: "POST", body: { days: Number(f.days) } });
        }}
      >
        <Field label="Give Pro days without payment" name="days" type="number" min={1} max={1095} defaultValue={30} error={fieldError(grant.error, "days")} hint={user.pro_until ? `Pro until ${day(user.pro_until)}. New days are added at the end.` : "The user is on the Free plan."} />
        <FormError error={grant.error} />
        <Button type="submit" kind="quiet" busy={grant.isPending}>
          Give days
        </Button>
        {/* 0 days ends Pro at once */}
        {user.pro_until && (
          <Button kind="danger" busy={grant.isPending} onClick={() => grant.mutate({ path: `/admin/users/${user.id}/grant`, method: "POST", body: { days: 0 } })}>
            End Pro now
          </Button>
        )}
      </form>
      <Button kind="quiet" className="mt-4 w-full" onClick={onClose}>
        Close
      </Button>
    </Dialog>
  );
}
