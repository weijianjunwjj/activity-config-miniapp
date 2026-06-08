import { createRouter, createWebHistory } from 'vue-router'

// 路由按 SPEC §8.1 规划，本增量仅落地 activity-list；
// edit / applications / funnel 页随后续增量（step 6/8/10）逐个补齐。
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/activities' },
    {
      path: '/activities',
      name: 'activity-list',
      component: () => import('@/pages/activity-list/index.vue'),
    },
  ],
})
