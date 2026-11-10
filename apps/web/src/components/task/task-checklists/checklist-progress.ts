export function checklistProgress(items: { isCompleted: boolean }[]) {
  const total = items.length;
  const completed = items.filter((item) => item.isCompleted).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percent };
}
