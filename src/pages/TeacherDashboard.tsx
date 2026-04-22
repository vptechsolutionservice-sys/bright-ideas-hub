import { DashboardShell } from "@/components/DashboardShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const TeacherDashboard = () => (
  <DashboardShell title="Teacher Dashboard">
    <Card>
      <CardHeader>
        <CardTitle>Welcome</CardTitle>
        <CardDescription>Attendance, homework, and class tools will appear here.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Modules coming soon.
      </CardContent>
    </Card>
  </DashboardShell>
);

export default TeacherDashboard;
