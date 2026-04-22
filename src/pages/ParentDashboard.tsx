import { DashboardShell } from "@/components/DashboardShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ParentDashboard = () => (
  <DashboardShell title="Student / Parent Dashboard">
    <Card>
      <CardHeader>
        <CardTitle>Welcome</CardTitle>
        <CardDescription>Attendance, homework, and fees will appear here.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Modules coming soon.
      </CardContent>
    </Card>
  </DashboardShell>
);

export default ParentDashboard;
