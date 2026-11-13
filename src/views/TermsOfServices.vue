
<script setup lang="ts">
const sections = [
  { id: 'introduction', title: '1. Introduction' },
  { id: 'acceptance', title: '2. Acceptance of Terms' },
  { id: 'accounts', title: '3. User Accounts' },
  { id: 'responsibilities', title: '4. User Responsibilities' },
  { id: 'services', title: '5. Use of Services' },
  { id: 'privacy', title: '6. Privacy and Data' },
  { id: 'intellectual-property', title: '7. Intellectual Property' },
  { id: 'availability', title: '8. Service Availability' },
  { id: 'termination', title: '9. Account Termination' },
  { id: 'changes', title: '10. Changes to These Terms' },
  { id: 'contact', title: '11. Contact Information' }
]
</script>

<template>
  <div class="terms-page">

    <!-- Navigation -->
    <header class="navbar">
      <a href="/" class="logo">KanBan Board</a>

      <p class="nav-login">
        Already a member?
        <a href="/login">Log in</a>
      </p>
    </header>

    <!-- Main content -->
    <main class="terms-container">

      <section class="terms-card">

        <!-- Page heading -->
        <div class="terms-heading">
          <span class="terms-label">LEGAL INFORMATION</span>

          <h1>
            Terms of <span>Service</span>
          </h1>

          <p>
            Please read these terms and conditions carefully before using
            KanBan Board.
          </p>

          <div class="terms-meta">
            <span>Last updated: [Insert date]</span>
            <span class="meta-divider"></span>
            <span>Reading time: 8 minutes</span>
          </div>
        </div>

        <!-- Placeholder notice -->
        <div class="terms-notice">
          <strong>Placeholder document</strong>
          <p>
            This page currently contains Lorem Ipsum placeholder text.
          </p>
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

          <section id="introduction">
            <h2>1. Introduction</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Vestibulum ante ipsum primis in faucibus orci luctus et
              ultrices posuere cubilia curae. Integer vitae justo nec
              lectus consequat tincidunt. Sed euismod, mauris at
              facilisis malesuada, neque libero consequat sapien,
              vel tincidunt lectus ligula vitae nunc.
            </p>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Praesent vulputate, sapien vel tincidunt consequat,
              lorem erat posuere lectus, at tristique neque nulla
              sed augue.
            </p>
          </section>

          <section id="acceptance">
            <h2>2. Acceptance of Terms</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Curabitur euismod, neque sed tincidunt tincidunt, justo
              ipsum consequat neque, vel facilisis nisl augue vel
              mauris.
            </p>
            <p>
              Donec vitae neque at erat interdum tincidunt. Nulla
              facilisi. Morbi ac augue eget ligula vestibulum
              pellentesque. Suspendisse potenti.
            </p>
          </section>

          <section id="accounts">
            <h2>3. User Accounts</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Aenean consequat, felis non tincidunt elementum, lorem
              nulla tincidunt justo, vitae tincidunt ipsum magna
              vitae neque.
            </p>
            <ul>
              <li>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</li>
              <li>Vestibulum ante ipsum primis in faucibus orci luctus.</li>
              <li>Integer vitae justo nec lectus consequat tincidunt.</li>
              <li>Praesent vulputate sapien vel tincidunt consequat.</li>
            </ul>
          </section>

          <section id="responsibilities">
            <h2>4. User Responsibilities</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Sed consequat sem sed lacus interdum, eget malesuada
              lorem consequat. Donec commodo, magna vitae malesuada
              interdum, neque neque consequat lectus, vitae
              sollicitudin libero felis vel sapien.
            </p>
            <p>
              Nunc malesuada, velit non volutpat malesuada, sapien
              libero interdum erat, quis tincidunt lacus lectus
              vitae augue.
            </p>
          </section>

          <section id="services">
            <h2>5. Use of Services</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Integer vitae justo nec lectus consequat tincidunt.
              Suspendisse potenti. Duis consequat, sapien vitae
              malesuada tristique, massa risus tincidunt ligula,
              sed consequat neque lorem quis arcu.
            </p>
            <p>
              Aliquam erat volutpat. Proin tincidunt lorem vitae
              mauris consequat, sed vestibulum lacus suscipit.
              Mauris commodo augue vitae lorem tincidunt.
            </p>
          </section>

          <section id="privacy">
            <h2>6. Privacy and Data</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Sed euismod, mauris at facilisis malesuada, neque
              libero consequat sapien, vel tincidunt lectus ligula
              vitae nunc.
            </p>
            <p>
              Vestibulum ante ipsum primis in faucibus orci luctus
              et ultrices posuere cubilia curae. Donec vitae neque
              at erat interdum tincidunt.
            </p>
          </section>

          <section id="intellectual-property">
            <h2>7. Intellectual Property</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Praesent vulputate sapien vel tincidunt consequat.
              Curabitur euismod, neque sed tincidunt tincidunt,
              justo ipsum consequat neque.
            </p>
          </section>

          <section id="availability">
            <h2>8. Service Availability</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Aenean consequat felis non tincidunt elementum.
              Integer vitae justo nec lectus consequat tincidunt.
            </p>
          </section>

          <section id="termination">
            <h2>9. Account Termination</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Donec commodo, magna vitae malesuada interdum, neque
              neque consequat lectus. Nulla facilisi.
            </p>
            <p>
              Morbi ac augue eget ligula vestibulum pellentesque.
              Suspendisse potenti. Sed euismod mauris at facilisis
              malesuada.
            </p>
          </section>

          <section id="changes">
            <h2>10. Changes to These Terms</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Vestibulum ante ipsum primis in faucibus orci luctus
              et ultrices posuere cubilia curae. Praesent vulputate
              sapien vel tincidunt consequat.
            </p>
          </section>

          <section id="contact">
            <h2>11. Contact Information</h2>
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit.
              Integer vitae justo nec lectus consequat tincidunt.
              Donec vitae neque at erat interdum tincidunt.
            </p>
            <p>
              <strong>Email:</strong> [Insert contact email]
            </p>
          </section>

        </article>

        <!-- Footer navigation -->
        <footer class="terms-footer">
          <a href="/" class="back-link">
            <span aria-hidden="true">←</span>
            Back to home
          </a>

          <p>
            © {{ new Date().getFullYear() }} KanBan Board.
            All rights reserved.
          </p>
        </footer>

      </section>
    </main>
  </div>
</template>

<style scoped>
/* ========================================
   TERMS PAGE LAYOUT
======================================== */

.terms-page {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-page);
  color: var(--color-text-main);
  font-family: Arial, Helvetica, sans-serif;
}

/* ========================================
   MAIN CONTENT
======================================== */

.terms-container {
  flex: 1;
  width: 100%;
  padding: 45px 20px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.terms-card {
  width: 100%;
  max-width: 900px;
  padding: 45px 55px;
  background: var(--background);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(23, 33, 43, 0.08);
}

/* ========================================
   PAGE HEADING
======================================== */

.terms-heading {
  padding-bottom: 28px;
  border-bottom: 1px solid var(--color-border);
}

.terms-label {
  display: inline-block;
  margin-bottom: 12px;
  color: var(--color-brand);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.5px;
}

.terms-heading h1 {
  margin: 0 0 12px;
  color: var(--color-text-main);
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.8px;
}

.terms-heading h1 span {
  color: var(--color-brand);
}

.terms-heading > p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 15px;
  line-height: 1.6;
}

.terms-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.meta-divider {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--color-brand);
}

/* ========================================
   PLACEHOLDER NOTICE
======================================== */

.terms-notice {
  margin: 25px 0;
  padding: 16px 18px;
  border: 1px solid var(--color-brand);
  border-left: 4px solid var(--color-brand);
  border-radius: 6px;
  background: var(--color-page);
}

.terms-notice strong {
  display: block;
  margin-bottom: 5px;
  color: var(--color-brand);
  font-size: 14px;
}

.terms-notice p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.6;
}

/* ========================================
   TABLE OF CONTENTS
======================================== */

.terms-toc {
  margin: 30px 0;
  padding: 24px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-page);
}

.terms-toc h2 {
  margin: 0 0 16px;
  color: var(--color-text-main);
  font-size: 17px;
}

.terms-toc ol {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 25px;
  margin: 0;
  padding-left: 20px;
}

.terms-toc li {
  padding-left: 3px;
  color: var(--color-brand);
  font-size: 13px;
}

.terms-toc a {
  color: var(--color-text-secondary);
  font-weight: 500;
  text-decoration: none;
  transition: color 0.2s;
}

.terms-toc a:hover {
  color: var(--color-brand);
  text-decoration: underline;
}

/* ========================================
   TERMS CONTENT
======================================== */

.terms-content {
  width: 100%;
}

.terms-content section {
  padding: 25px 0;
  border-bottom: 1px solid var(--color-border);
  scroll-margin-top: 25px;
}

.terms-content section:last-child {
  border-bottom: none;
}

.terms-content h2 {
  margin: 0 0 16px;
  color: var(--color-text-main);
  font-size: 19px;
  font-weight: 700;
}

.terms-content p {
  margin: 0 0 14px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.85;
}

.terms-content p:last-child {
  margin-bottom: 0;
}

.terms-content ul {
  margin: 12px 0 15px;
  padding-left: 24px;
}

.terms-content li {
  margin-bottom: 9px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.terms-content li::marker {
  color: var(--color-brand);
}

.terms-content strong {
  color: var(--color-text-main);
}

/* ========================================
   FOOTER
======================================== */

.terms-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  margin-top: 15px;
  padding-top: 25px;
  border-top: 1px solid var(--color-border);
  text-align: center;
}

.back-link {
  color: var(--color-brand);
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.back-link:hover {
  color: var(--color-brand-hover);
  text-decoration: underline;
}

.terms-footer p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}

/* ========================================
   TABLET
======================================== */

@media (max-width: 767px) {
  .terms-container {
    padding: 25px 16px;
  }

  .terms-card {
    padding: 30px 25px;
  }

  .terms-heading h1 {
    font-size: 28px;
  }

  .terms-toc ol {
    grid-template-columns: 1fr;
    gap: 13px;
  }
}

/* ========================================
   SMALL MOBILE
======================================== */

@media (max-width: 400px) {
  .terms-container {
    padding: 18px 12px;
  }

  .terms-card {
    padding: 24px 18px;
  }

  .terms-heading h1 {
    font-size: 25px;
  }

  .terms-heading > p {
    font-size: 14px;
  }

  .terms-toc {
    padding: 18px;
  }

  .terms-content h2 {
    font-size: 17px;
  }

  .terms-content p,
  .terms-content li {
    font-size: 13px;
  }
}
</style>
