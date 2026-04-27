<template>
  <div class="home">
    <div class="utility-buttons-top">
      <button class="source-button" @click="openSourceCode">Source</button>
      <button class="guide-button" @click="openGuide">Guide</button>
    </div>

    <!-- Hero section -->
    <section class="hero">
      <div class="hero-content">
        <h1 class="title">Spirit of Kiro</h1>
        <p class="tagline">An infinite AI-powered crafting workshop</p>
        <div class="cta-buttons">
          <router-link to="/signin" class="btn btn-primary">Play Now</router-link>
        </div>
      </div>
    </section>

    <!-- Feature cards -->
    <section class="features">
      <div class="feature-card">
        <div class="feature-icon">📦</div>
        <h2>Pull Unique Items</h2>
        <p>
          Every item is generated fresh by AI — its own name, description, damage value, and quirks.
          No two items are ever the same.
        </p>
      </div>
      <div class="feature-card">
        <div class="feature-icon">⚒️</div>
        <h2>Craft &amp; Transform</h2>
        <p>
          Use an item's skills on other items at the workbench. Cut, weld, enchant, cook — if there's
          a verb for it, you can probably do it.
        </p>
      </div>
      <div class="feature-card">
        <div class="feature-icon">💰</div>
        <h2>Sell to the Appraiser</h2>
        <p>
          The AI appraiser analyzes your item and pays you a cut of its value. Build up your gold
          and keep crafting.
        </p>
      </div>
    </section>

    <!-- Footer -->
    <footer class="footer">
      <p>Built with <a href="https://kiro.dev" target="_blank" rel="noopener">Kiro</a> · &gt;95% AI-written code · MIT-0 License</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
const openSourceCode = () => {
  window.open('https://github.com/kirodotdev/spirit-of-kiro/', '_blank')
}

const openGuide = () => {
  window.open('https://kiro.dev/docs/guides/learn-by-playing/', '_blank')
}
</script>

<style scoped>
/* ── Layout ── */
.home {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-color: #0a0a0a;
  background-image:
    radial-gradient(ellipse 80% 50% at 50% -10%, rgba(76, 175, 80, 0.12) 0%, transparent 70%);
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
}

/* ── Utility buttons ── */
.utility-buttons-top {
  position: fixed;
  top: 20px;
  right: 20px;
  display: flex;
  gap: 10px;
  z-index: 100;
}

.source-button {
  padding: 8px 16px;
  background-color: #2196F3;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.source-button:hover {
  background-color: #1976D2;
}

.guide-button {
  padding: 8px 16px;
  background-color: #FF9800;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background-color 0.2s;
}

.guide-button:hover {
  background-color: #F57C00;
}

/* ── Hero ── */
.hero {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 2rem;
  text-align: center;
}

.hero-content {
  max-width: 640px;
}

.title {
  font-size: clamp(3rem, 8vw, 5.5rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  margin-bottom: 1rem;
  background: linear-gradient(135deg, #ffffff 40%, #4CAF50 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.tagline {
  font-size: clamp(1rem, 2.5vw, 1.25rem);
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 2.5rem;
  line-height: 1.5;
}

.cta-buttons {
  display: flex;
  gap: 1rem;
  justify-content: center;
  flex-wrap: wrap;
}

.btn {
  display: inline-block;
  padding: 0.85rem 2.5rem;
  font-size: 1.05rem;
  font-weight: 500;
  text-decoration: none;
  border-radius: 6px;
  transition: transform 0.15s, box-shadow 0.15s, background-color 0.2s;
}

.btn:hover {
  transform: translateY(-2px);
}

.btn-primary {
  background: #4CAF50;
  color: #fff;
  box-shadow: 0 4px 20px rgba(76, 175, 80, 0.35);
}

.btn-primary:hover {
  background: #45a049;
  box-shadow: 0 6px 28px rgba(76, 175, 80, 0.5);
}

.btn-secondary {
  background: transparent;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.25);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.45);
}

/* ── Feature cards ── */
.features {
  width: 100%;
  max-width: 960px;
  padding: 4rem 2rem;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.5rem;
}

.feature-card {
  background: #111;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 2rem 1.75rem;
  transition: border-color 0.2s, transform 0.2s;
}

.feature-card:hover {
  border-color: rgba(76, 175, 80, 0.4);
  transform: translateY(-3px);
}

.feature-icon {
  font-size: 2rem;
  margin-bottom: 1rem;
}

.feature-card h2 {
  font-size: 1.15rem;
  font-weight: 600;
  margin-bottom: 0.75rem;
  color: #fff;
}

.feature-card p {
  font-size: 0.95rem;
  color: rgba(255, 255, 255, 0.55);
  line-height: 1.65;
}

/* ── Footer ── */
.footer {
  width: 100%;
  padding: 2rem;
  text-align: center;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.3);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  margin-top: auto;
}

.footer a {
  color: rgba(255, 255, 255, 0.5);
  text-decoration: none;
}

.footer a:hover {
  color: #4CAF50;
}

/* ── Responsive ── */
@media (max-width: 600px) {
  .cta-buttons {
    flex-direction: column;
    align-items: center;
  }

  .btn {
    width: 100%;
    max-width: 280px;
    text-align: center;
  }

  .features {
    padding: 3rem 1.25rem;
  }
}
</style>
