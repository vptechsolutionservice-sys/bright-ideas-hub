import { DashboardShell } from "@/components/DashboardShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SuperAdminDashboard = () => (
  <DashboardShell title="Super Admin" subtitle="System overview">
    <Card>
      <CardHeader>
        <CardTitle>Welcome, Super Admin</CardTitle>
        <CardDescription>
          Full system access. Modules will be added here as you build them out.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Use the Admin dashboard to create teachers and students.
      </CardContent>
    </Card>
  </DashboardShell>
);

export default SuperAdminDashboard;
