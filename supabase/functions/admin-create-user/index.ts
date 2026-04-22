// Edge function: admin creates a user (teacher or parent/student),
// generates a password recovery link, and emails it via Resend.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CreateUserBody {
  email: string;
  full_name: string;
  role: "teacher" | "parent";
  // teacher fields
  designation?: string;
  contact_number?: string;
  employee_type?: string;
  // parent/student fields
  student_full_name?: string;
  class_id?: string;
  admission_number?: string;
  roll_number?: string;
  parent_phone?: string;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
      Deno.env.get("SUPABASE_ANON_KEY")!;
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!RESEND_API_KEY) return json(500, { error: "RESEND_API_KEY not set" });

    // Verify caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) return json(401, { error: "Missing auth token" });

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return json(401, { error: "Invalid session" });
    }
    const callerId = userData.user.id;

    // Use service role for role check + admin ops
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: callerRoles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId);

    const allowed = (callerRoles ?? []).some((r: { role: string }) =>
      r.role === "principal" || r.role === "super_admin"
    );
    if (!allowed) return json(403, { error: "Forbidden" });

    const body = (await req.json()) as CreateUserBody;
    const { email, full_name, role } = body;
    if (!email || !full_name || !role) {
      return json(400, { error: "email, full_name, role required" });
    }
    if (role !== "teacher" && role !== "parent") {
      return json(400, { error: "Invalid role" });
    }

    // 1) Create user (email confirmed so reset flow works directly)
    const { data: created, error: createErr } = await admin.auth.admin
      .createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name, role },
      });
    if (createErr || !created.user) {
      return json(400, { error: createErr?.message ?? "User create failed" });
    }
    const newUserId = created.user.id;

    // 2) Insert role
    await admin.from("user_roles").insert({ user_id: newUserId, role });

    // 3) Profile
    await admin.from("profiles").upsert(
      {
        user_id: newUserId,
        full_name,
        email,
        force_password_change: true,
      },
      { onConflict: "user_id" },
    );

    // 4) Domain row
    if (role === "teacher") {
      await admin.from("employees").insert({
        user_id: newUserId,
        full_name,
        official_email: email,
        designation: body.designation ?? null,
        contact_number: body.contact_number ?? null,
        employee_type: body.employee_type ?? "Teaching",
      });
    } else {
      // parent + linked student
      const { data: parentRow } = await admin
        .from("parents")
        .insert({
          user_id: newUserId,
          name: full_name,
          email,
          contact_number: body.parent_phone ?? null,
        })
        .select("id")
        .single();

      if (body.student_full_name && body.admission_number) {
        const { data: studentRow } = await admin
          .from("students")
          .insert({
            full_name: body.student_full_name,
            admission_number: body.admission_number,
            roll_number: body.roll_number ?? null,
            class_id: body.class_id ?? null,
            parent_user_id: newUserId,
            parent_email: email,
            parent_name: full_name,
            parent_phone: body.parent_phone ?? null,
          })
          .select("id")
          .single();

        if (parentRow?.id && studentRow?.id) {
          await admin.from("parent_student_link").insert({
            parent_id: parentRow.id,
            student_id: studentRow.id,
          });
        }
      }
    }

    // 5) Generate password recovery link
    const origin = req.headers.get("origin") ?? "";
    const redirectTo = `${origin}/reset-password`;

    const { data: linkData, error: linkErr } = await admin.auth.admin
      .generateLink({
        type: "recovery",
        email,
        options: { redirectTo },
      });
    if (linkErr) {
      return json(500, { error: `Link generation failed: ${linkErr.message}` });
    }
    const actionLink = linkData.properties?.action_link ?? "";

    // 6) Send email via Resend
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;background:#fff;color:#111">
        <h2 style="margin:0 0 16px">Welcome to School ERP</h2>
        <p>Hello ${full_name},</p>
        <p>An account has been created for you.</p>
        <p><b>Email:</b> ${email}<br/><b>Role:</b> ${role}</p>
        <p>Click the button below to set your password and log in:</p>
        <p style="margin:24px 0">
          <a href="${actionLink}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Set Password</a>
        </p>
        <p style="font-size:12px;color:#666">If the button doesn't work, copy this link:<br/>${actionLink}</p>
      </div>`;

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "School ERP <onboarding@resend.dev>",
        to: [email],
        subject: "Welcome to School ERP - Set your password",
        html,
      }),
    });

    const resendBody = await resendRes.json().catch(() => ({}));
    const emailOk = resendRes.ok;

    // log email attempt (best-effort)
    await admin.from("email_logs").insert({
      recipient_email: email,
      subject: "Welcome to School ERP - Set your password",
      body: html,
      status: emailOk ? "sent" : "failed",
      type: "invite",
      sent_by: callerId,
      message_id: resendBody?.id ?? null,
      failure_reason: emailOk ? null : JSON.stringify(resendBody),
    });

    return json(200, {
      success: true,
      user_id: newUserId,
      email_sent: emailOk,
      email_error: emailOk ? null : resendBody,
    });
  } catch (e) {
    return json(500, { error: (e as Error).message });
  }
});
