
<script setup lang="ts">
import termsData from '../data/termsOfServices.json'
import '../assets/css/terms-of-service.css'

const sections = termsData.sections
</script>

<template>
  <div class="terms-page">
    <!-- Main content -->
    <main class="terms-container">
      <section class="terms-card">
        <!-- Page heading -->
        <div class="terms-heading">
          <span class="terms-label">LEGAL INFORMATION</span>

          <h1>Terms of <span>Service</span></h1>

          <p>{{ termsData.description }}</p>

          <div class="terms-meta">
            <span>Last updated: {{ termsData.lastUpdated }}</span>
            <span class="meta-divider"></span>
            <span>Reading time: {{ termsData.readingTime }}</span>
          </div>
        </div>

        <!-- Placeholder notice -->
        <div class="terms-notice">
          <strong>{{ termsData.notice.title }}</strong>
          <p>{{ termsData.notice.text }}</p>
        </div>

        <!-- Table of contents -->
        <aside class="terms-toc">
          <h2>Contents</h2>

          <ol>
            <li v-for="section in sections" :key="section.id">
              <a :href="`#${section.id}`">
                {{ section.title }}
              </a>
            </li>
          </ol>
        </aside>

        <!-- Terms content -->
        <article class="terms-content">
          <section
              v-for="section in sections"
              :key="section.id"
              :id="section.id"
          >
            <h2>{{ section.title }}</h2>

            <p
                v-for="(paragraph, index) in section.paragraphs"
                :key="index"
            >
              {{ paragraph }}
            </p>

            <ul v-if="section.list">
              <li
                  v-for="(item, index) in section.list"
                  :key="index"
              >
                {{ item }}
              </li>
            </ul>

            <p v-if="section.contactEmail">
              <strong>Email:</strong> {{ section.contactEmail }}
            </p>
          </section>
        </article>

        <!-- Footer navigation -->
        <footer class="terms-footer">
          <a href="/" class="back-link">
            <span aria-hidden="true">←</span>
            Back to home
          </a>

          <p>© {{ new Date().getFullYear() }} KanBan Board. All rights reserved.</p>
        </footer>
      </section>
    </main>
  </div>
</template>
