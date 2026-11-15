
<script setup lang="ts">
const emit = defineEmits<{
  navigate: [path: string]
}>()

const sections = [
  { id: 'introduction', title: '1. Introduction' },
  { id: 'information', title: '2. Information We Collect' },
  { id: 'usage', title: '3. How We Use Your Information' },
  { id: 'storage', title: '4. Data Storage and Security' },
  { id: 'sharing', title: '5. Sharing Your Information' },
  { id: 'cookies', title: '6. Cookies and Technologies' },
  { id: 'retention', title: '7. Data Retention' },
  { id: 'rights', title: '8. Your Privacy Rights' },
  { id: 'third-party', title: '9. Third-Party Services' },
  { id: 'changes', title: '10. Changes to This Policy' },
  { id: 'contact', title: '11. Contact Us' }
]
</script>

<template>
  <div class="privacy-page">
    <!-- Navigation -->
    <header class="navbar">
      <a
          href="/"
          class="logo"
          @click.prevent="emit('navigate', '/')"
      >
        KanBan Board
      </a>

      <p class="nav-login">
        <a
            href="/"
            @click.prevent="emit('navigate', '/')"
        >
          Back to Sign Up
        </a>
      </p>
    </header>

    <!-- Main content -->
    <main class="privacy-container">
      <article class="privacy-card">

        <!-- Heading -->
        <div class="privacy-heading">
          <h1>
            Privacy
            <span class="orange-text">Policy</span>
          </h1>

          <p>
            Learn how KanBan Board collects, uses and protects your
            personal information.
          </p>

          <div class="privacy-meta">
            <span>Last updated: 13 November 2026</span>
            <span>•</span>
            <span>Placeholder document</span>
          </div>
        </div>

        <!-- Placeholder warning -->
        <div class="privacy-notice">
          <strong>Important notice</strong>
          <p>
            This page is currently a template.
          </p>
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

          <section id="introduction">
            <h2>1. Introduction</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              KanBan Board respects your privacy and is committed to
              protecting your personal information.
            </p>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              This Privacy Policy explains how information may be
              collected, processed, stored and used when interacting
              with the application.
            </p>
          </section>

          <section id="information">
            <h2>2. Information We Collect</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Depending on how the application is configured, information
              may include:
            </p>
            <ul>
              <li>Account information, such as your name and email address.</li>
              <li>Authentication information associated with your account.</li>
              <li>Tasks, projects and other content you create.</li>
              <li>Technical information relating to application usage.</li>
            </ul>
          </section>

          <section id="usage">
            <h2>3. How We Use Your Information</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Information may be used to:
            </p>
            <ul>
              <li>Create and manage user accounts.</li>
              <li>Provide the application's features and functionality.</li>
              <li>Maintain and improve application performance.</li>
              <li>Protect the application against unauthorised access.</li>
              <li>Respond to support requests and enquiries.</li>
            </ul>
          </section>

          <section id="storage">
            <h2>4. Data Storage and Security</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Information is stored using the application's configured
              database and infrastructure.
            </p>
            <p>
              Appropriate technical and organisational measures should
              be implemented to protect personal information against
              accidental loss, unauthorised access, alteration or disclosure.
            </p>
          </section>

          <section id="sharing">
            <h2>5. Sharing Your Information</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Personal information should only be shared where necessary
              to operate the application, comply with legal obligations
              or otherwise as permitted by applicable law.
            </p>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Details of any third-party data recipients must be added
              before publication.
            </p>
          </section>

          <section id="cookies">
            <h2>6. Cookies and Technologies</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              The application may use cookies or similar technologies
              to support functionality, maintain sessions and improve
              the user experience.
            </p>
            <p>
              Any cookies used, their purposes and applicable consent
              requirements should be clearly explained here.
            </p>
          </section>

          <section id="retention">
            <h2>7. Data Retention</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Personal information should only be retained for as long
              as necessary for the purposes for which it was collected,
              subject to applicable legal requirements.
            </p>
          </section>

          <section id="rights">
            <h2>8. Your Privacy Rights</h2>
            <p>
              Depending on your location and applicable data protection
              legislation, you may have rights concerning your personal
              information, including:
            </p>
            <ul>
              <li>The right to access your personal information.</li>
              <li>The right to request corrections to inaccurate information.</li>
              <li>The right to request deletion of your information.</li>
              <li>The right to restrict or object to certain processing.</li>
              <li>The right to data portability, where applicable.</li>
              <li>The right to withdraw consent where processing relies on consent.</li>
            </ul>
            <p>
              These rights are subject to applicable legal conditions
              and exemptions.
            </p>
          </section>

          <section id="third-party">
            <h2>9. Third-Party Services</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              The application may integrate with third-party services
              that process information independently.
            </p>
            <p>
              Any relevant third-party providers, their purposes and
              links to their privacy policies should be identified here.
            </p>
          </section>

          <section id="changes">
            <h2>10. Changes to This Policy</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              This Privacy Policy may be updated periodically to reflect
              changes to the application, its practices or applicable
              legal requirements.
            </p>
            <p>
              Any significant changes should be communicated through
              an appropriate channel.
            </p>
          </section>

          <section id="contact">
            <h2>11. Contact Us</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              If you have questions about this Privacy Policy or how
              your personal information is handled, please contact
              the application operator.
            </p>
            <p>
              <strong>Contact email:</strong> [Insert contact email]
            </p>
          </section>

        </div>

        <!-- Footer -->
        <footer class="privacy-footer">
          <a
              href="/"
              @click.prevent="emit('navigate', '/')"
          >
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
