export function checklistProgress(items: { isCompleted: boolean }[]) {
  const total = items.length;
  const completed = items.filter((item) => item.isCompleted).length;
  return { completed, total, ratio: total === 0 ? 0 : completed / total };
}
