import { AccountStateRingCard } from "../components/AccountStateRingCard";
import { PlatformBreakdownCard } from "../components/PlatformBreakdownCard";
import { KpiStrip, type KpiMetrics } from "../components/KpiStrip";
import { ReminderCallout } from "../components/ReminderCallout";
import { RenewalTimelineCard, type RenewalTimelineItem } from "../components/RenewalTimelineCard";
import { WelcomeBanner } from "../components/WelcomeBanner";
import type { UpcomingRenewalSummary } from "../lib/dashboardFormatters";
import type { Profile } from "../lib/ipc";

export type AccountFilter = "all" | "active" | "inactive" | "pending" | "renewed";

type DashboardViewProps = {
  profiles: Profile[];
  kpiMetrics: KpiMetrics;
  upcomingRenewal: UpcomingRenewalSummary | null;
  timelineItems: RenewalTimelineItem[];
  onNavigateAccounts: (filter?: AccountFilter, search?: string, selectedProfileId?: number | null) => void;
  onNavigateCalendar?: () => void;
  onDismissOverduePlatform?: (profileId: number) => void;
};

export function DashboardView({
  profiles,
  kpiMetrics,
  upcomingRenewal,
  timelineItems,
  onNavigateAccounts,
  onDismissOverduePlatform,
}: DashboardViewProps) {
  return (
    <>
      <WelcomeBanner />

      <KpiStrip
        metrics={kpiMetrics}
        onSelectFilter={(filter) => {
          onNavigateAccounts(filter);
        }}
      />

      <ReminderCallout
        upcoming={upcomingRenewal}
        onViewDetails={() => {
          onNavigateAccounts("all", "", upcomingRenewal?.profileId ?? null);
        }}
      />

      <div className="dashboard-split">
        <PlatformBreakdownCard
          profiles={profiles}
          onViewAll={() => onNavigateAccounts("all")}
          onSelectPlatform={(platform) => onNavigateAccounts("all", platform)}
        />
        <AccountStateRingCard
          pendingAccounts={kpiMetrics.pendingAccounts}
          renewedAccounts={kpiMetrics.renewedAccounts}
          onSelectAccountState={(state) => onNavigateAccounts(state)}
        />
        <RenewalTimelineCard
          items={timelineItems}
          onDismissOverdue={
            onDismissOverduePlatform
              ? (item) => {
                  if (item.profileId != null) {
                    onDismissOverduePlatform(item.profileId);
                  }
                }
              : undefined
          }
        />
      </div>
    </>
  );
}
