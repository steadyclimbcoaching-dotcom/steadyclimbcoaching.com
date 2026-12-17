import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isGoogleMeetConfigured, isGoogleOAuthClientConfigured } from "@/lib/video/googleMeet";
import { isZoomConfigured } from "@/lib/video/zoom";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import { BRAND } from "@/lib/brand";

// Whether booking confirmations can include a video link. Shown on the
// Availability page; the dashboard only warns when neither is connected.
export default async function VideoCallsCard() {
  const [googleConnected, role] = await Promise.all([isGoogleMeetConfigured(), getCurrentAdminRole()]);
  // Richard (client role) sees plain-language status; env var names are
  // only useful to the agency doing the setup.
  const isAgency = role === "agency";
  const notSetUp = "Not set up yet — your web developer handles this.";
  const googleClientConfigured = isGoogleOAuthClientConfigured();
  const zoomConfigured = isZoomConfigured();

  return (
  <Card id="video-calls" className="scroll-mt-20">
    <CardHeader>
      <CardTitle>Video calls</CardTitle>
      <CardDescription>Whether booking confirmations can include a video link.</CardDescription>
    </CardHeader>
    <CardContent className="grid gap-4 sm:grid-cols-2">
      <IntegrationStatus
        name="Zoom"
        ok={zoomConfigured}
        detail={
          zoomConfigured
            ? isAgency
              ? "Connected via Server-to-Server OAuth."
              : "Connected — Zoom links are added to bookings automatically."
            : isAgency
              ? "Not configured — set ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET."
              : notSetUp
        }
      />
      <IntegrationStatus
        name="Google Meet"
        ok={googleConnected}
        detail={
          googleConnected
            ? "Connected — Google Meet links are added to bookings automatically."
            : googleClientConfigured
              ? isAgency
                ? "OAuth client configured but not connected yet."
                : `Ready to connect — use the link below and sign in with ${BRAND.ownerFirstName}'s Google account.`
              : isAgency
                ? "Not configured — set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET."
                : notSetUp
        }
        action={
          googleClientConfigured ? (
            <a href="/api/admin/google/connect" className="text-sm text-primary underline underline-offset-4">
              {googleConnected ? "Reconnect" : "Connect"} Google Calendar
            </a>
          ) : null
        }
      />
    </CardContent>
  </Card>
  );
}

function IntegrationStatus({
  name,
  ok,
  detail,
  action,
}: {
  name: string;
  ok: boolean;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{name}</p>
        <Badge variant="outline" className={ok ? "border-success/40 bg-success/10 text-success" : "text-muted-foreground"}>
          {ok ? "Connected" : "Not connected"}
        </Badge>
      </div>
      <p className="mt-1 text-sm break-words text-muted-foreground">{detail}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
