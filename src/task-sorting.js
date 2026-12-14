import { settings } from './machine-settings.js';
import { PRIORITIES, isDone, priorityOf } from './task-store.js';

const STATUS_RANK = { progress: 0, todo: 1 };
const priorityRank = (task) => Object.keys(PRIORITIES).indexOf(priorityOf(task));
const compareAscending = (first, second) => (first < second ? -1 : first > second ? 1 : 0);
const hasDate = (task) => Boolean(task.date);
const hasDateAndTime = (task) => Boolean(task.date && task.time);
const compareDates = (first, second) => compareAscending(first.date, second.date);
const compareDatesThenTimes = (first, second) => compareDates(first, second) || compareAscending(first.time, second.time);

function compareSortGroups(first, second) {
  return (settings.sortBy.status ? STATUS_RANK[first.status] - STATUS_RANK[second.status] : 0) ||
    (settings.sortBy.priority ? priorityRank(first) - priorityRank(second) : 0);
}

function splitIntoRuns(items, belongTogether) {
  const runs = [];
  for (const item of items) {
    const lastRun = runs.at(-1);
    if (lastRun && belongTogether(lastRun[0], item)) lastRun.push(item);
    else runs.push([item]);
  }
  return runs;
}

function sortWithinOwnPlaces(tasks, takesPartInSort, compare) {
  const sortedParticipants = tasks.filter(takesPartInSort).sort(compare);
  let nextParticipantIndex = 0;
  return tasks.map((task) => (takesPartInSort(task) ? sortedParticipants[nextParticipantIndex++] : task));
}

function sortGroupByDateAndTime(group) {
  const sortedByDate = sortWithinOwnPlaces(group, hasDate, compareDates);
  return sortWithinOwnPlaces(sortedByDate, hasDateAndTime, compareDatesThenTimes);
}

export function sortOpenTasks(tasks) {
  const groupedTasks = tasks.filter((task) => !isDone(task)).sort(compareSortGroups);
  if (!settings.sortBy.dateTime) return groupedTasks;
  const sameGroup = (first, second) => compareSortGroups(first, second) === 0;
  return splitIntoRuns(groupedTasks, sameGroup).flatMap(sortGroupByDateAndTime);
}
