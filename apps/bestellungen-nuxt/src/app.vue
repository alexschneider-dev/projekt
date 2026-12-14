<script setup lang="ts">
import {
  type Bestellung,
  client,
  fehler,
} from "./client";


const liste = ref<Bestellung[]>([]);
const suche = ref("");
const filter = ref("");
const artikel = ref("");
const menge = ref(1);
const sichtbar = ref(10);
const meldung = ref("");
const problem = ref("");
const formularfehler = ref("");
const speichert = ref(false);
const geladen = ref(false);
const offen = computed(() => liste.value.filter(eintrag => !eintrag.verarbeitetAm).length);
const treffer = computed(() => liste.value.filter(eintrag => {
  const passt = (eintrag.artikel + " " + eintrag.id).toLowerCase().includes(suche.value.trim().toLowerCase());

  return passt && (!filter.value || Boolean(eintrag.verarbeitetAm) === (filter.value === "fertig"));
}));
const zeit = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
});
let abruf = 0;

async function laden() {
  const nummer = ++abruf;
  try {
    const { data } = await client.GET("/bestellungen/api/v1/orders");
    if (nummer !== abruf) return;
    if (!data) {
      problem.value = fehler.laden;
      return;
    }

    liste.value = data;
    geladen.value = true;
    problem.value = "";
  } catch {
    if (nummer === abruf) problem.value = fehler.laden;
  }
}

async function bestellen() {
  if (speichert.value) return;
  formularfehler.value = "";
  meldung.value = "";
  if (!artikel.value.trim()) {
    formularfehler.value = fehler.artikel;
    return;
  }

  speichert.value = true;
  try {
    const { data } = await client.POST("/bestellungen/api/v1/orders", {
      body: {
        artikel: artikel.value.trim(),
        menge: menge.value,
      },
    });
    if (!data) {
      formularfehler.value = fehler.speichern;
      return;
    }

    meldung.value = data.menge + " × " + data.artikel + " bestellt.";
    artikel.value = "";
    menge.value = 1;
    filter.value = "";
    suche.value = "";
    await laden();
  } catch {
    formularfehler.value = fehler.speichern;
  } finally {
    speichert.value = false;
  }
}

let timer: ReturnType<typeof setInterval>;
onMounted(() => {
  void laden();
  timer = setInterval(() => {
    if (!document.hidden && offen.value) void laden();
  }, 3000);
});
onUnmounted(() => clearInterval(timer));
</script>

<template>
  <header>
    <div class="wrap">
      <div class="brand"><span class="mark"></span>Zentrale</div>
      <nav aria-label="Anwendungen">
        <a href="/lager/">Lager</a>
        <a class="active" aria-current="page" href="/auftraege/">Bestellungen</a>
      </nav>
    </div>
  </header>
  <main class="wrap">
    <div class="line">
      <div>
        <p class="eyebrow">Auftragsverwaltung</p>
        <h1>Bestellungen</h1>
      </div>
      <button class="secondary" @click="laden">↻ Aktualisieren</button>
    </div>
    <p v-if="problem" role="alert" class="error">{{ problem }}</p>
    <div class="stats">
      <article><span class="stat-icon">▤</span><div><small>Gesamt</small><strong>{{ liste.length }}</strong></div></article>
      <article><span class="stat-icon">✓</span><div><small>Verarbeitet</small><strong>{{ liste.length - offen }}</strong></div></article>
      <article><span class="stat-icon">◷</span><div><small>Offen</small><strong>{{ offen }}</strong></div></article>
    </div>
    <div class="workspace">
      <section class="surface">
        <h2 class="px-6 pt-5">Bestellverlauf</h2>
        <div class="filters">
          <input v-model="suche" type="search" aria-label="Bestellungen durchsuchen" placeholder="Artikel oder Bestellnummer suchen">
          <select v-model="filter" aria-label="Verarbeitung">
            <option value="">Alle Status</option>
            <option value="offen">Offen</option>
            <option value="fertig">Verarbeitet</option>
          </select>
        </div>
        <table v-if="treffer.length">
          <thead><tr><th>Artikel</th><th>Menge</th><th>Kafka-Status</th></tr></thead>
          <tbody>
            <tr v-for="eintrag in treffer.slice(0, sichtbar)" :key="eintrag.id">
              <td>
                <details>
                  <summary>{{ eintrag.artikel }}</summary>
                  <small>{{ eintrag.id }}</small>
                  <small v-if="eintrag.verarbeitetAm">Verarbeitet am {{ zeit.format(new Date(eintrag.verarbeitetAm)) }}</small>
                </details>
                <time>{{ zeit.format(new Date(eintrag.erstelltAm)) }}</time>
              </td>
              <td>{{ eintrag.menge }}</td>
              <td>
                <span class="pill" :class="{ warn: !eintrag.verarbeitetAm }">
                  {{ eintrag.verarbeitetAm ? "Verarbeitet" : "Offen" }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else-if="!problem" class="empty">{{ geladen ? "Keine Bestellungen gefunden." : "Bestellungen werden geladen …" }}</p>
        <footer class="line">
          {{ treffer.length }} Treffer
          <button v-if="sichtbar < treffer.length" @click="sichtbar += 10">Mehr anzeigen</button>
        </footer>
      </section>
      <aside class="surface">
        <h2>Neue Bestellung</h2>
        <form @submit.prevent="bestellen">
          <label>Artikel<input v-model="artikel" placeholder="z. B. Tasse" required maxlength="120"></label>
          <label>Menge<input v-model.number="menge" type="number" min="1" max="1000" required></label>
          <button class="primary" :disabled="speichert">Bestellung anlegen</button>
        </form>
        <p v-if="meldung" class="success wrap-anywhere" role="status">{{ meldung }}</p>
        <p v-if="formularfehler" class="error" role="alert">{{ formularfehler }}</p>
      </aside>
    </div>
  </main>
</template>
