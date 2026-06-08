<script setup lang="ts"></script>

<template>
  <el-container class="app">
    <el-header class="app__header">
      <span class="app__title">活动配置后台</span>
    </el-header>
    <el-main class="app__main">
      <router-view />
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
.app__header {
  display: flex;
  align-items: center;
  background: #1f2d3d;
  color: #fff;
}
.app__title {
  font-size: 18px;
  font-weight: 600;
}
.app__main {
  background: #f5f7fa;
}
</style>
