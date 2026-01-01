<script setup lang="ts">
import { useConfirmDialog } from '@/composables/useConfirmDialog'

const { isOpen, options, isLoading, handleConfirm, handleCancel } = useConfirmDialog()
</script>

<template>
  <dialog class="modal" :class="{ 'modal-open': isOpen }">
    <div class="modal-box">
      <h3 class="text-lg font-bold">{{ options.title }}</h3>
      <p class="py-4">{{ options.message }}</p>
      <div class="modal-action">
        <button
          class="btn btn-ghost"
          :disabled="isLoading"
          @click="handleCancel"
        >
          {{ options.cancelText }}
        </button>
        <button
          class="btn"
          :class="options.confirmClass"
          :disabled="isLoading"
          @click="handleConfirm"
        >
          <span v-if="isLoading" class="loading loading-spinner loading-sm"></span>
          {{ options.confirmText }}
        </button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button @click="handleCancel">close</button>
    </form>
  </dialog>
</template>
