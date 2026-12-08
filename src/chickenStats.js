const separatedBehaviors = new Set(['separation', 'separated', 'isolated', 'straying', 'strayed', 'tách đàn']);

function normalizeBehavior(behavior) {
  return String(behavior ?? '').trim().toLocaleLowerCase('vi');
}

export function getChickenStats(flockData) {
  const chickens = Array.isArray(flockData?.chickens) ? flockData.chickens : null;
  if (!flockData || !chickens) {
    return { total: flockData?.total_tracks ?? null, normal: null, standing: null, separated: null };
  }

  const standingCount = chickens.filter((chicken) => normalizeBehavior(chicken.behavior) === 'standing').length;
  const separatedCount = chickens.filter((chicken) => separatedBehaviors.has(normalizeBehavior(chicken.behavior))).length;
  const totalCount = flockData.total_tracks ?? chickens.length;

  return {
    total: totalCount,
    normal: Math.max(totalCount - standingCount - separatedCount, 0),
    standing: standingCount,
    separated: separatedCount
  };
}
