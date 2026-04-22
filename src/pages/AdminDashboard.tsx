import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell } from "@/components/DashboardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";

type Role = "teacher" | "parent";

interface FormState {
  role: Role;
  email: string;
  full_name: string;
  designation: string;
  contact_number: string;
  student_full_name: string;
  admission_number: string;
  roll_number: string;
  class_id: string;
  parent_phone: string;
}

const initial: FormState = {
  role: "teacher",
  email: "",
  full_name: "",
  designation: "",
  contact_number: "",
  student_full_name: "",
  admission_number: "",
  roll_number: "",
  class_id: "",
  parent_phone: "",
};

const AdminDashboard = () => {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(initial);

  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("id, name, section, grade")
        .order("grade");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [students, employees] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("employees").select("id", { count: "exact", head: true }),
      ]);
      return {
        students: students.count ?? 0,
        employees: employees.count ?? 0,
      };
    },
  });

  const createUser = useMutation({
    mutationFn: async (payload: FormState) => {
      const { data, error } = await supabase.functions.invoke(
        "admin-create-user",
        { body: payload },
      );
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (data: any) => {
      toast.success(
        data?.email_sent
          ? "User created. Invite email sent."
          : "User created. Email failed to send — check email_logs.",
      );
      setForm(initial);
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.full_name) {
      toast.error("Email and name are required");
      return;
    }
    if (form.role === "parent" && (!form.student_full_name || !form.admission_number)) {
      toast.error("Student name and admission number required");
      return;
    }
    createUser.mutate(form);
  };

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <DashboardShell title="Admin Dashboard" subtitle="Principal control panel">
      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Students</CardDescription>
            <CardTitle className="text-3xl">{stats?.students ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Employees</CardDescription>
            <CardTitle className="text-3xl">{stats?.employees ?? "—"}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" /> Create User
          </CardTitle>
          <CardDescription>
            Creates the account, sends a password-setup email via Resend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            value={form.role}
            onValueChange={(v) => set("role", v as Role)}
          >
            <TabsList>
              <TabsTrigger value="teacher">Teacher</TabsTrigger>
              <TabsTrigger value="parent">Student (Parent)</TabsTrigger>
            </TabsList>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Full name</Label>
                  <Input
                    value={form.full_name}
                    onChange={(e) => set("full_name", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    required
                  />
                </div>
              </div>

              <TabsContent value="teacher" className="mt-0 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Designation</Label>
                    <Input
                      value={form.designation}
                      onChange={(e) => set("designation", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Contact number</Label>
                    <Input
                      value={form.contact_number}
                      onChange={(e) => set("contact_number", e.target.value)}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="parent" className="mt-0 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Student full name</Label>
                    <Input
                      value={form.student_full_name}
                      onChange={(e) => set("student_full_name", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Admission number</Label>
                    <Input
                      value={form.admission_number}
                      onChange={(e) => set("admission_number", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Roll number</Label>
                    <Input
                      value={form.roll_number}
                      onChange={(e) => set("roll_number", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Parent phone</Label>
                    <Input
                      value={form.parent_phone}
                      onChange={(e) => set("parent_phone", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label>Class</Label>
                    <Select
                      value={form.class_id}
                      onValueChange={(v) => set("class_id", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select class" />
                      </SelectTrigger>
                      <SelectContent>
                        {(classes ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                            {c.section ? ` - ${c.section}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>

              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create user & send invite
              </Button>
            </form>
          </Tabs>
        </CardContent>
      </Card>
    </DashboardShell>
  );
};

export default AdminDashboard;
