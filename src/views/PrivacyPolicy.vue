
<script setup lang="ts">
import privacyData from '../data/privacyPolicy.json'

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

<style scoped>
.privacy-page {
  min-height: 100vh;
  background: var(--color-page);
  color: var(--color-text-main);
}

.privacy-container {
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 55px 24px;
}

.privacy-card {
  padding: 45px 55px;
  background: var(--background);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.045);
}

.privacy-heading {
  padding-bottom: 30px;
  border-bottom: 1px solid var(--color-border);
}

.privacy-heading h1 {
  margin: 0 0 12px;
  font-size: 32px;
  font-weight: 750;
  letter-spacing: -0.8px;
}

.orange-text {
  color: var(--color-brand);
}

.privacy-heading > p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 15px;
  line-height: 1.7;
}

.privacy-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.privacy-notice {
  margin: 25px 0;
  padding: 16px 18px;
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--color-brand);
  border-radius: 6px;
  background: var(--color-page);
}

.privacy-notice strong {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
}

.privacy-notice p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.privacy-toc {
  margin: 30px 0;
  padding: 22px 25px;
  background: var(--color-page);
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.privacy-toc h2 {
  margin: 0 0 15px;
  font-size: 17px;
}

.privacy-toc ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 25px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.privacy-toc a {
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
}

.privacy-toc a:hover {
  color: var(--color-brand);
  text-decoration: underline;
}

.privacy-content section {
  padding: 25px 0;
  border-bottom: 1px solid var(--color-border);
  scroll-margin-top: 25px;
}

.privacy-content section:last-child {
  border-bottom: none;
}

.privacy-content h2 {
  margin: 0 0 15px;
  font-size: 19px;
  font-weight: 700;
}

.privacy-content p,
.privacy-content li {
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.85;
}

.privacy-content p {
  margin: 0 0 13px;
}

.privacy-content p:last-child {
  margin-bottom: 0;
}

.privacy-content ul {
  padding-left: 23px;
  margin: 12px 0;
}

.privacy-content li {
  padding-left: 4px;
  margin-bottom: 7px;
}

.privacy-content strong {
  color: var(--color-text-main);
}

.privacy-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 15px;
  margin-top: 25px;
  padding-top: 25px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 13px;
}

.privacy-footer a {
  color: var(--color-brand);
  font-weight: 600;
  text-decoration: none;
}

.privacy-footer a:hover {
  text-decoration: underline;
}

@media (max-width: 650px) {
  .privacy-container {
    padding: 25px 14px;
  }

  .privacy-card {
    padding: 28px 22px;
  }

  .privacy-heading h1 {
    font-size: 27px;
  }

  .privacy-toc ul {
    grid-template-columns: 1fr;
  }

  .privacy-footer {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 380px) {
  .privacy-card {
    padding: 24px 16px;
  }
}
</style>
