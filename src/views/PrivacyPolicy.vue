<script setup lang="ts">
import privacyData from '../data/privacyPolicy.json'
import '../assets/css/privacyPolicy.css'

const emit = defineEmits<{
  navigate: [path: string]
}>()

const sections = privacyData.sections
</script>

<template>
  <div class="privacy-page">
    <!-- Main content -->
    <main class="privacy-container">
      <article class="privacy-card">
        <!-- Heading -->
        <div class="privacy-heading">
          <h1>
            Privacy
            <span class="orange-text">Policy</span>
          </h1>

          <p>{{ privacyData.description }}</p>

          <div class="privacy-meta">
            <span>Last updated: {{ privacyData.lastUpdated }}</span>
            <span>•</span>
            <span>Placeholder document</span>
          </div>
        </div>

        <!-- Placeholder warning -->
        <div class="privacy-notice">
          <strong>{{ privacyData.notice.title }}</strong>
          <p>{{ privacyData.notice.text }}</p>
        </div>

        <!-- Table of contents -->
        <nav class="privacy-toc" aria-label="Table of contents">
          <h2>Contents</h2>

          <ul>
            <li v-for="section in sections" :key="section.id">
              <a :href="`#${section.id}`">
                {{ section.title }}
              </a>
            </li>
          </ul>
        </nav>

        <!-- Privacy policy -->
        <div class="privacy-content">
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

            <p
                v-for="(paragraph, index) in section.additionalParagraphs || []"
                :key="`additional-${index}`"
            >
              {{ paragraph }}
            </p>

            <p v-if="section.contactEmail">
              <strong>Contact email:</strong> {{ section.contactEmail }}
            </p>
          </section>
        </div>

        <!-- Footer -->
        <footer class="privacy-footer">
          <a href="/" @click.prevent="emit('navigate', '/')">
            Back to Sign Up
          </a>

          <span>© {{ new Date().getFullYear() }} KanBan Board</span>
        </footer>
      </article>
    </main>
  </div>
</template>
