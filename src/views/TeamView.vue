<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/api.ts'
import { currentUser } from '@/stores/auth'
import type { Role, TeamWithMembers } from '@/../server/db/schema'

// Comes from the URL (/teams/:teamId) via `props: true` in the router.
const props = defineProps<{ teamId: string }>()

const router = useRouter()

// The logged-in user's id ('' while logged out and being redirected to /login).
const myId = computed(() => currentUser.value?.id ?? '')

// Send logged-out visitors to the login page (also covers an expired saved session).
watch(
  currentUser,
  (user) => {
    if (!user) void router.replace('/login')
  },
  { immediate: true },
)

// Readable names for the role values stored in the database.
const ROLE_LABELS: Record<Role, string> = {
  developer: 'Developer',
  senior_developer: 'Senior developer',
  project_manager: 'Project manager',
  admin: 'Admin',
}

// Pill colours per role. Full class names are written out so Tailwind can find them.
const ROLE_PILL_CLASSES: Record<Role, string> = {
  developer: 'bg-gray-100 text-gray-700',
  senior_developer: 'bg-purple-50 text-purple-700',
  project_manager: 'bg-blue-50 text-blue-700',
  admin: 'bg-brand/10 text-brand',
}

// "Ann" + "Admin" -> "AA", for the avatar circle.
function initials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

// The database stores UTC like "2026-11-30 12:44:02"; show it as "30 Nov 2026".
function formatDate(dbDate: string) {
  return new Date(`${dbDate.replace(' ', 'T')}Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Shared look for the form inputs and buttons.
const inputClass =
  'mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30'
const buttonClass =
  'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2'

// ---- Loading the team ----
const team = ref<TeamWithMembers | null>(null)
const loading = ref(true)
const loadError = ref('')

// The current user's role, found in the members list the server already sent.
const myRole = computed(() => team.value?.members.find((m) => m.userId === myId.value)?.role)
// Only decides what to SHOW; the server still checks permissions on every request.
const canManage = computed(() => myRole.value === 'admin' || myRole.value === 'project_manager')

async function loadTeam() {
  try {
    team.value = await api.getTeam(props.teamId)
    title.value = team.value.title
    description.value = team.value.description
    loadError.value = ''
  } catch (e) {
    loadError.value = (e as Error).message
  }
}

// ---- Edit details form ----
const title = ref('')
const description = ref('')
const editError = ref('')
const editSuccess = ref('')

async function saveDetails() {
  editError.value = ''
  editSuccess.value = ''
  try {
    await api.updateTeam(props.teamId, {
      title: title.value,
      description: description.value,
    })
    await loadTeam()
    editSuccess.value = 'Saved'
  } catch (e) {
    editError.value = (e as Error).message
  }
}

// ---- Members list: show 5, then "See more" ----
const MEMBERS_SHOWN = 5
const showAllMembers = ref(false)
const visibleMembers = computed(() => {
  const members = team.value?.members ?? []
  return showAllMembers.value ? members : members.slice(0, MEMBERS_SHOWN)
})
const hiddenCount = computed(() => Math.max(0, (team.value?.members.length ?? 0) - MEMBERS_SHOWN))

// ---- Add member panel (search by exact email) ----
type Candidate = { userId: string; firstName: string; lastName: string; email: string }

const addOpen = ref(false)
const emailInput = ref<HTMLInputElement | null>(null)
const searchEmail = ref('')
const candidate = ref<Candidate | null>(null)
const newMemberRole = ref<Role>('developer')
const searchError = ref('')
const addError = ref('')
const addSuccess = ref('')

// Only admins may make someone an admin (the server enforces the same rule).
const roleOptions = computed(() =>
  (Object.keys(ROLE_LABELS) as Role[]).filter((r) => r !== 'admin' || myRole.value === 'admin'),
)

function resetAddPanel() {
  searchEmail.value = ''
  candidate.value = null
  newMemberRole.value = 'developer'
  searchError.value = ''
  addError.value = ''
  addSuccess.value = ''
}

async function openAdd() {
  resetAddPanel()
  addOpen.value = true
  await nextTick() // wait for the panel to appear before focusing the email box
  emailInput.value?.focus()
}

function closeAdd() {
  addOpen.value = false
  resetAddPanel()
}

async function findCandidate() {
  candidate.value = null
  searchError.value = ''
  addError.value = ''
  addSuccess.value = ''
  if (!searchEmail.value.trim()) {
    searchError.value = 'Enter an email address'
    return
  }
  try {
    candidate.value = await api.findTeamCandidate(props.teamId, searchEmail.value)
  } catch (e) {
    searchError.value = (e as Error).message // e.g. "No user with that email"
  }
}

async function addMember() {
  if (!candidate.value) return
  addError.value = ''
  const added = candidate.value
  try {
    await api.addTeamMember(props.teamId, {
      userId: added.userId,
      role: newMemberRole.value,
    })
    await loadTeam()
    // Keep the panel open, cleared, ready for the next person.
    resetAddPanel()
    addSuccess.value = `${added.firstName} ${added.lastName} added`
    emailInput.value?.focus()
  } catch (e) {
    addError.value = (e as Error).message
  }
}

// ---- Remove member (admins only) ----
const isAdmin = computed(() => myRole.value === 'admin')
// The member whose row is showing "Remove …?" (only one at a time).
const confirmingId = ref<string | null>(null)
const removeError = ref('')

function startRemove(memberId: string) {
  confirmingId.value = memberId
  removeError.value = ''
}

function cancelRemove() {
  confirmingId.value = null
  removeError.value = ''
}

async function removeMember(memberId: string) {
  removeError.value = ''
  try {
    await api.removeTeamMember(props.teamId, memberId)
    confirmingId.value = null
    if (memberId === myId.value) {
      await router.push('/teams') // you've left the team, so go back to your list
      return
    }
    await loadTeam()
  } catch (e) {
    removeError.value = (e as Error).message // shown on the row being confirmed
  }
}

// ---- Transfer ownership (owner only) ----
const isOwner = computed(() => team.value?.ownerId === myId.value)
// Everyone except you. They're already listed on this page, so nothing new is revealed.
const transferOptions = computed(
  () => team.value?.members.filter((m) => m.userId !== myId.value) ?? [],
)
const newOwnerId = ref('')
const newOwner = computed(() => transferOptions.value.find((m) => m.userId === newOwnerId.value))
const confirmingTransfer = ref(false)
const transferError = ref('')
const transferSuccess = ref('')

function startTransfer() {
  transferError.value = ''
  transferSuccess.value = ''
  if (!newOwner.value) {
    transferError.value = 'Choose a member to make owner'
    return
  }
  confirmingTransfer.value = true
}

function cancelTransfer() {
  confirmingTransfer.value = false
  transferError.value = ''
}

async function transferTeam() {
  const chosen = newOwner.value
  if (!chosen) return
  transferError.value = ''
  try {
    // The server sends back the updated team, so there's no need to reload it.
    team.value = await api.transferOwnership(props.teamId, chosen.userId)
    confirmingTransfer.value = false
    newOwnerId.value = ''
    transferSuccess.value = `${chosen.firstName} ${chosen.lastName} is now the owner`
  } catch (e) {
    transferError.value = (e as Error).message
  }
}

onMounted(async () => {
  if (!currentUser.value) return // being redirected to /login
  await loadTeam()
  loading.value = false
})
</script>

<template>
  <main class="mx-auto max-w-2xl px-4 py-10">
    <RouterLink
      to="/teams"
      class="text-sm text-text-secondary outline-none transition-colors hover:text-brand focus-visible:text-brand"
    >
      ← My teams
    </RouterLink>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading team…</p>
    <p v-else-if="loadError" class="mt-4 text-red-700">{{ loadError }}</p>

    <template v-else-if="team">
      <header class="mt-4 flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold text-text-main">{{ team.title }}</h1>
          <p class="mt-1 text-text-secondary">{{ team.description }}</p>
        </div>
        <span class="mt-2 shrink-0 text-sm text-text-secondary">
          {{ team.members.length }} {{ team.members.length === 1 ? 'member' : 'members' }}
        </span>
      </header>

      <!-- Members (everyone in the team can see this) -->
      <section class="mt-8">
        <div class="flex items-center justify-between gap-4">
          <h2 class="text-sm font-semibold uppercase tracking-wide text-text-secondary">Members</h2>
          <button
            v-if="canManage && !addOpen"
            type="button"
            class="rounded-lg border border-brand px-3 py-1 text-sm font-medium text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            @click="openAdd"
          >
            + Add
          </button>
        </div>

        <div class="mt-3 overflow-hidden rounded-xl border border-border bg-background shadow-sm">
          <!-- Add member panel (admins and project managers only) -->
          <div v-if="addOpen" class="space-y-3 border-b border-border bg-page/60 p-4">
            <form class="flex flex-wrap items-center gap-2" @submit.prevent="findCandidate">
              <label class="min-w-0 flex-1">
                <span class="sr-only">Email address</span>
                <input
                  ref="emailInput"
                  v-model="searchEmail"
                  type="email"
                  placeholder="Email address"
                  autocomplete="off"
                  class="block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                />
              </label>
              <button type="submit" :class="buttonClass">Find</button>
              <button
                type="button"
                class="rounded-lg px-3 py-2 text-sm text-text-secondary transition-colors hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                @click="closeAdd"
              >
                Cancel
              </button>
            </form>

            <p v-if="searchError" class="text-sm text-red-700">{{ searchError }}</p>

            <div
              v-if="candidate"
              class="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3"
            >
              <span
                aria-hidden="true"
                class="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand"
              >
                {{ initials(candidate.firstName, candidate.lastName) }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold text-text-main">
                  {{ candidate.firstName }} {{ candidate.lastName }}
                </span>
                <span class="block truncate text-sm text-text-secondary">{{
                  candidate.email
                }}</span>
              </span>
              <label>
                <span class="sr-only">Role</span>
                <select
                  v-model="newMemberRole"
                  class="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  <option v-for="role in roleOptions" :key="role" :value="role">
                    {{ ROLE_LABELS[role] }}
                  </option>
                </select>
              </label>
              <button type="button" :class="buttonClass" @click="addMember">Add to team</button>
            </div>

            <p v-if="addError" class="text-sm text-red-700">{{ addError }}</p>
            <p v-if="addSuccess" class="text-sm text-green-700">{{ addSuccess }}</p>
          </div>

          <ul class="divide-y divide-border">
            <li v-for="member in visibleMembers" :key="member.userId" class="px-4 py-3">
              <div class="flex items-center gap-4">
                <span
                  aria-hidden="true"
                  class="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand"
                >
                  {{ initials(member.firstName, member.lastName) }}
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-2">
                    <span class="truncate font-semibold text-text-main">
                      {{ member.firstName }} {{ member.lastName }}
                    </span>
                    <span
                      v-if="member.userId === team.ownerId"
                      class="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-text-secondary"
                    >
                      Owner
                    </span>
                  </span>
                  <span class="block truncate text-sm text-text-secondary">
                    {{ member.email }} · Joined {{ formatDate(member.joinedAt) }}
                  </span>
                </span>
                <span
                  class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  :class="ROLE_PILL_CLASSES[member.role]"
                >
                  {{ ROLE_LABELS[member.role] }}
                </span>
                <button
                  v-if="isAdmin && member.userId !== team.ownerId && confirmingId !== member.userId"
                  type="button"
                  class="shrink-0 rounded-md px-2 py-1 text-sm text-text-secondary transition-colors hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  @click="startRemove(member.userId)"
                >
                  Remove
                </button>
              </div>

              <!-- Inline confirm for this row -->
              <div v-if="confirmingId === member.userId" class="mt-3 pl-14">
                <div class="flex flex-wrap items-center justify-end gap-2">
                  <span class="mr-auto text-sm text-text-main">
                    Remove {{ member.firstName }} {{ member.lastName }} from this team?
                  </span>
                  <button
                    type="button"
                    class="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    @click="removeMember(member.userId)"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-border px-3 py-1.5 text-sm text-text-main transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    @click="cancelRemove"
                  >
                    Cancel
                  </button>
                </div>
                <p v-if="removeError" class="mt-2 text-sm text-red-700">{{ removeError }}</p>
              </div>
            </li>
          </ul>

          <button
            v-if="hiddenCount > 0"
            type="button"
            class="block w-full border-t border-border px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-page hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
            @click="showAllMembers = !showAllMembers"
          >
            {{ showAllMembers ? 'See less' : `See more (${hiddenCount})` }}
          </button>
        </div>
      </section>

      <!-- Manage team (admins and project managers only) -->
      <section v-if="canManage" class="mt-8">
        <h2 class="text-sm font-semibold uppercase tracking-wide text-text-secondary">
          Manage team
        </h2>
        <div
          class="mt-3 divide-y divide-border rounded-xl border border-border bg-background shadow-sm"
        >
          <!-- Shown after a transfer, outside the owner-only part (which then disappears) -->
          <p v-if="transferSuccess" class="px-5 py-3 text-sm text-green-700">
            {{ transferSuccess }}
          </p>

          <!-- Team details -->
          <form class="space-y-4 p-5" @submit.prevent="saveDetails">
            <h3 class="font-semibold text-text-main">Team details</h3>
            <label class="block">
              <span class="text-sm font-medium text-text-main">Title</span>
              <input v-model="title" maxlength="100" :class="inputClass" />
            </label>
            <label class="block">
              <span class="text-sm font-medium text-text-main">Description</span>
              <textarea
                v-model="description"
                maxlength="500"
                rows="3"
                :class="inputClass"
              ></textarea>
            </label>
            <div class="flex items-center justify-end gap-3">
              <p v-if="editError" class="mr-auto text-sm text-red-700">{{ editError }}</p>
              <p v-if="editSuccess" class="mr-auto text-sm text-green-700">{{ editSuccess }}</p>
              <button type="submit" :class="buttonClass">Save</button>
            </div>
          </form>

          <!-- Transfer ownership (owner only) -->
          <div v-if="isOwner" class="space-y-4 p-5">
            <div>
              <h3 class="font-semibold text-text-main">Transfer ownership</h3>
              <p class="mt-1 text-sm text-text-secondary">
                The new owner becomes an admin. You'll stay an admin.
              </p>
            </div>

            <p v-if="transferOptions.length === 0" class="text-sm text-text-secondary">
              Add another member before you can transfer ownership.
            </p>

            <template v-else>
              <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label class="block min-w-0 flex-1">
                  <span class="text-sm font-medium text-text-main">New owner</span>
                  <select v-model="newOwnerId" :class="inputClass" :disabled="confirmingTransfer">
                    <option value="" disabled>Choose a member…</option>
                    <option v-for="m in transferOptions" :key="m.userId" :value="m.userId">
                      {{ m.firstName }} {{ m.lastName }} ({{ m.email }})
                    </option>
                  </select>
                </label>
                <button
                  v-if="!confirmingTransfer"
                  type="button"
                  :class="buttonClass"
                  @click="startTransfer"
                >
                  Transfer
                </button>
              </div>

              <!-- Inline confirm -->
              <div
                v-if="confirmingTransfer && newOwner"
                class="flex flex-wrap items-center justify-end gap-2"
              >
                <span class="mr-auto text-sm text-text-main">
                  Make {{ newOwner.firstName }} {{ newOwner.lastName }} the owner? They'll become an
                  admin; you'll stay an admin.
                </span>
                <button
                  type="button"
                  class="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                  @click="transferTeam"
                >
                  Transfer
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-border px-3 py-1.5 text-sm text-text-main transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  @click="cancelTransfer"
                >
                  Cancel
                </button>
              </div>
            </template>

            <p v-if="transferError" class="text-sm text-red-700">{{ transferError }}</p>
          </div>
        </div>
      </section>
    </template>
  </main>
</template>
