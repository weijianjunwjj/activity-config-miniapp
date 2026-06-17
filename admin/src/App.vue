<script setup lang="ts"></script>

<template>
  <el-container class="app">
    <el-header class="app__bar">
      <div class="app__brand">
        <span class="app__logo">AC</span>
        <span class="app__name">活动配置控制台</span>
        <span class="app__tag">CONSOLE</span>
      </div>
    </el-header>
    <el-main class="app__main">
      <!-- :key=fullPath：/activity-edit/:id? 同组件跨路由强制重挂载，防 scope 状态串味 -->
      <router-view :key="$route.fullPath" />
    </el-main>
  </el-container>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
}
.app {
  height: 100vh;
}
/* —— SaaS 顶栏 —— */
.app__bar {
  height: 56px !important;
  display: flex;
  align-items: center;
  background: #161a2e;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-shrink: 0;
  padding: 0 24px;
}
.app__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.app__logo {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: linear-gradient(135deg, #4f6ef7 0%, #6a5bef 100%);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 1px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(79, 110, 247, 0.4);
}
.app__name {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}
.app__tag {
  font-family: var(--d-mono);
  font-size: 11px;
  letter-spacing: 1.5px;
  color: #8e9ad0;
  border: 1px solid rgba(142, 154, 208, 0.3);
  border-radius: 999px;
  padding: 2px 10px;
}
/* main = 视口 − 顶栏；内容超高时只在 main 内滚动 */
.app__main {
  padding: 0;
  background: var(--d-bg-grad);
  overflow-y: auto;
}
</style>
