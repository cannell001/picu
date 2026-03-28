import "server-only";

type PendingApprovalNotificationPayload = {
  userId: string;
  email: string | null;
  requestedRole: string | null;
};

type ApprovalDecisionNotificationPayload = {
  userId: string;
  email: string | null;
  rejectionReason?: string;
};

type ApprovalNotificationResult = {
  queued: boolean;
  delivered: boolean;
  error: string | null;
};

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

function getNotificationSenderEmail(): string | null {
  return process.env.APPROVAL_NOTIFICATIONS_FROM_EMAIL ?? process.env.RESEND_FROM_EMAIL ?? null;
}

async function sendEmail(message: EmailMessage): Promise<ApprovalNotificationResult> {
  const resendApiKey = process.env.RESEND_API_KEY ?? null;
  const from = getNotificationSenderEmail();

  if (!resendApiKey || !from) {
    const missing = [!resendApiKey ? "RESEND_API_KEY" : null, !from ? "APPROVAL_NOTIFICATIONS_FROM_EMAIL (or RESEND_FROM_EMAIL)" : null]
      .filter(Boolean)
      .join(", ");

    const errorMessage = `Approval notification email not sent. Missing env: ${missing}`;
    console.error("[approval-notifications] Email provider is not configured", {
      missing,
      recipient: message.to,
      subject: message.subject
    });

    return {
      queued: false,
      delivered: false,
      error: errorMessage
    };
  }

  let response: Response;

  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text
      })
    });
  } catch (error) {
    console.error("[approval-notifications] Resend request threw", {
      recipient: message.to,
      subject: message.subject,
      error
    });

    return {
      queued: false,
      delivered: false,
      error: "Resend request failed before delivery"
    };
  }

  if (!response.ok) {
    const body = await response.text();
    const errorMessage = `Resend API failed (${response.status})`;

    console.error("[approval-notifications] Resend request failed", {
      status: response.status,
      statusText: response.statusText,
      body,
      recipient: message.to,
      subject: message.subject
    });

    return {
      queued: false,
      delivered: false,
      error: errorMessage
    };
  }

  return {
    queued: true,
    delivered: true,
    error: null
  };
}

// Future server-side notification integration layer.
// Keep notification providers and secrets out of client code.
export async function sendPendingApprovalNotification(payload: PendingApprovalNotificationPayload) {
  void payload;
  return { queued: false, delivered: false, error: null };
}

export async function sendApprovalGrantedNotification(payload: ApprovalDecisionNotificationPayload) {
  if (!payload.email) {
    return {
      queued: false,
      delivered: false,
      error: `Cannot send approval notification for user ${payload.userId}: email is missing`
    };
  }

  return sendEmail({
    to: payload.email,
    subject: "Account Approved",
    text: "Your PICU Diagnosis & Analysis account has been approved. You can now log in to the system."
  });
}

export async function sendRejectionNotification(payload: ApprovalDecisionNotificationPayload) {
  if (!payload.email) {
    return {
      queued: false,
      delivered: false,
      error: `Cannot send rejection notification for user ${payload.userId}: email is missing`
    };
  }

  const rejectionReason = payload.rejectionReason?.trim() || "No reason was provided.";

  return sendEmail({
    to: payload.email,
    subject: "Account Request Update",
    text: [
      "Your PICU Diagnosis & Analysis account request was not approved.",
      "",
      "Reason:",
      rejectionReason,
      "",
      "If appropriate, you may contact the administrator for more information."
    ].join("\n")
  });
}
