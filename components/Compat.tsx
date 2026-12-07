import { worksWith, type Needs } from "@/lib/compat";

export function WorksWith({ needs }: { needs: Needs; locked?: boolean }) {
  const line = worksWith(needs);
  if (!line) return <div className="box compat" id="works-with"><h2>What you need</h2><p className="muted">Nothing to connect. Use the details you provide and check the result.</p></div>;
  return (<div className="box compat" id="works-with"><h2>What you need</h2><p><b>{line}</b></p>
    {(needs.email || needs.calendar) && <p className="muted">Before you set this up, check that your AI assistant can connect to the email or calendar app you use. Your assistant provider may require its own subscription.</p>}
    <p className="muted" style={{ fontSize: 13 }}>Scheduling, web access and connections depend on your assistant, plan and region. Confirm support before setting up a task.</p></div>);
}
