<script setup lang="ts"></script>

<template>
  <el-container class="app">
    <el-header class="app__header">
      <span class="app__title">活动配置后台</span>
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
/* 容器占满一屏；el-header 取自身高度，el-main 默认 flex:1 吃掉剩余高度 */
.app {
  height: 100vh;
}
.app__header {
  display: flex;
  align-items: center;
  background: #1f2d3d;
  color: #fff;
  flex-shrink: 0;
}
.app__title {
  font-size: 18px;
  font-weight: 600;
}
/* main = 视口 − 头部；内容超高时只在 main 内滚动，整页不出滚动条 */
.app__main {
  background: #f5f7fa;
  overflow-y: auto;
}
</style>
