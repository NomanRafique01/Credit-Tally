import { AccountOverviewCard } from "../components/AccountOverviewCard";
import { KpiStrip, type KpiMetrics } from "../components/KpiStrip";
import { ReminderCallout } from "../components/ReminderCallout";
import { RenewalTimelineCard, type RenewalTimelineItem } from "../components/RenewalTimelineCard";
import { WelcomeBanner } from "../components/WelcomeBanner";
import type { UpcomingRenewalSummary } from "../lib/dashboardFormatters";

export type AccountFilter = "all" | "active" | "inactive" | "renewed";

type DashboardViewProps = {
  kpiMetrics: KpiMetrics;
  upcomingRenewal: UpcomingRenewalSummary | null;
  timelineItems: RenewalTimelineItem[];
  onNavigateAccounts: (filter?: AccountFilter) => void;
  onNavigateCalendar: () => void;
};

export function DashboardView({
  kpiMetrics,
  upcomingRenewal,
  timelineItems,
  onNavigateAccounts,
  onNavigateCalendar,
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
          onNavigateAccounts("all");
        }}
      />

      <div className="dashboard-split">
        <AccountOverviewCard
          activeAccounts={kpiMetrics.activeAccounts}
          inactiveAccounts={kpiMetrics.inactiveAccounts}
          onViewAll={() => onNavigateAccounts("all")}
        />
        <RenewalTimelineCard items={timelineItems} onViewCalendar={onNavigateCalendar} />
      </div>
    </>
  );
}
