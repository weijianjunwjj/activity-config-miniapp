import { createRouter, createWebHistory } from 'vue-router'

// 路由按 SPEC §8.1 规划；applications / funnel 页随后续增量（step 8/10）补齐。
// activity-edit 单路由 /activity-edit/:id? 兼容新建（无 id）与编辑（有 id）。
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/activities' },
    {
      path: '/activities',
      name: 'activity-list',
      component: () => import('@/pages/activity-list/index.vue'),
    },
    {
      path: '/activity-edit/:id?',
      name: 'activity-edit',
      component: () => import('@/pages/activity-edit/index.vue'),
    },
    {
      path: '/applications/:activityId',
      name: 'applications',
      component: () => import('@/pages/applications/index.vue'),
    },
    {
      path: '/funnel/:activityId',
      name: 'funnel',
      component: () => import('@/pages/funnel/index.vue'),
    },
  ],
})
