import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';
import type { RangeChangeProps } from '@inngest/components/DatePicker/RangePicker';

import NotFound from '@/components/Error/NotFound';
import { ExperimentDetailPage } from '@/components/Experiments/ExperimentDetailPage';
import { useBooleanFlag } from '@/components/FeatureFlags/hooks';
import {
  getExperimentUrlState,
  hasExperimentTimeRangeSearch,
  setExperimentPanelSearch,
  setExperimentScoringFormulaSearch,
  setExperimentShowInactiveSearch,
  setExperimentTimeRangeSearch,
  setExperimentVariantsSearch,
  validateExperimentDetailSearch,
  type ExperimentDetailPanel,
} from '@/lib/experiments/urlState';
import { useFunction } from '@/queries/functions';

function getCurrentSearchRecord(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};

  const search = new URLSearchParams(window.location.search);
  const record: Record<string, string | string[]> = {};
  for (const [key, value] of search.entries()) {
    const existing = record[key];
    if (existing === undefined) {
      record[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      record[key] = [existing, value];
    }
  }
  return record;
}

function mergeCurrentSearch(prev: Record<string, unknown>) {
  return { ...prev, ...getCurrentSearchRecord() };
}

function replaceCurrentSearch(search: Record<string, unknown>) {
  if (typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  url.search = '';
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined || value === null || value === false) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== false) {
          url.searchParams.append(key, String(item));
        }
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }

  window.history.replaceState(window.history.state, '', url);
}

export const Route = createFileRoute(
  '/_authed/env/$envSlug/experiments/$functionSlug/$experimentName/',
)({
  component: ExperimentDetailRoute,
  validateSearch: validateExperimentDetailSearch,
});

function ExperimentDetailRoute() {
  const { functionSlug, experimentName } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const experimentsEnabled = useBooleanFlag('experimentation-steps');
  const urlState = useMemo(() => getExperimentUrlState(search), [search]);
  const hasTimeRangeSearch = hasExperimentTimeRangeSearch(search);

  const updateTimeRange = useCallback(
    (range: RangeChangeProps) => {
      navigate({
        search: (prev) =>
          setExperimentTimeRangeSearch(mergeCurrentSearch(prev), range),
        replace: true,
      });
    },
    [navigate],
  );

  const updateSelectedVariants = useCallback(
    (variants: string[]) => {
      navigate({
        search: (prev) =>
          setExperimentVariantsSearch(mergeCurrentSearch(prev), variants),
        replace: true,
      });
    },
    [navigate],
  );

  const updateShowInactive = useCallback(
    (showInactive: boolean) => {
      navigate({
        search: (prev) =>
          setExperimentShowInactiveSearch(
            mergeCurrentSearch(prev),
            showInactive,
          ),
        replace: true,
      });
    },
    [navigate],
  );

  const updateActivePanel = useCallback(
    (panel: ExperimentDetailPanel) => {
      navigate({
        search: (prev) =>
          setExperimentPanelSearch(mergeCurrentSearch(prev), panel),
        replace: true,
      });
    },
    [navigate],
  );

  const updateScoringFormula = useCallback(
    (formulaParam: string | undefined) => {
      replaceCurrentSearch(
        setExperimentScoringFormulaSearch(
          getCurrentSearchRecord(),
          formulaParam,
        ),
      );
    },
    [],
  );

  const [{ data, fetching }] = useFunction({
    functionSlug: decodeURIComponent(functionSlug),
  });
  const functionID = data?.workspace.workflow?.id ?? null;

  if (experimentsEnabled.isReady && !experimentsEnabled.value) {
    return <NotFound />;
  }

  if (!fetching && functionID === null) {
    return <NotFound />;
  }

  if (functionID === null) {
    return null;
  }

  return (
    <ExperimentDetailPage
      experimentName={decodeURIComponent(experimentName)}
      functionID={functionID}
      timeRange={urlState.timeRange}
      hasTimeRangeSearch={hasTimeRangeSearch}
      onTimeRangeChange={updateTimeRange}
      selectedVariants={urlState.selectedVariants}
      onSelectedVariantsChange={updateSelectedVariants}
      showInactive={urlState.showInactive}
      onShowInactiveChange={updateShowInactive}
      activePanel={urlState.panel}
      onActivePanelChange={updateActivePanel}
      scoreFormula={urlState.scoreFormula}
      scoreFormulaParam={urlState.scoreFormulaParam}
      onScoringFormulaChange={updateScoringFormula}
    />
  );
}
