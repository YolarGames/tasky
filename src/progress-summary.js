import { releaseFloatingHearts } from './celebration-effects.js';
import { SCENES, getSceneIndex } from './daily-scenes.js';
import { restartAnimation, select } from './element-helpers.js';
import { getCurrentCategoryTasks, isDone, state } from './task-store.js';

const PERCENT = 100;
export function renderProgressSummary(celebrate = false) {
  const categoryTasks = getCurrentCategoryTasks();
  const completedCount = categoryTasks.filter(isDone).length;
  const percent = categoryTasks.length ? Math.round((completedCount / categoryTasks.length) * PERCENT) : 0;
  select('#progressSummary').textContent = categoryTasks.length ? `${completedCount} of ${categoryTasks.length} tasks completed` : 'No tasks yet';
  select('#progressFill').style.width = percent + '%';
  select('#progressPercent').textContent = percent + '%';

  const allDone = categoryTasks.length > 0 && completedCount === categoryTasks.length;
  select('#sceneText').innerHTML = allDone ? 'All done!<br/>You bloomed today 🌸' : SCENES[getSceneIndex()].text;
  if (celebrate && allDone) {
    restartAnimation(select('#sceneCard'), 'grow');
    releaseFloatingHearts();
  }
  document.querySelectorAll('.tab[data-id]').forEach((tab) => {
    const openCount = state.tasks.filter((task) => task.categoryId === tab.dataset.id && !isDone(task)).length;
    tab.querySelector('.count').textContent = openCount || '';
  });
  const openCount = state.tasks.filter((task) => !isDone(task)).length;
  select('#miniCount').textContent = openCount ? `· ${openCount} left` : '· all done 🌸';
}
