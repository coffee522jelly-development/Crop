<script lang="ts">
  import { onMount } from "svelte";
  import { open, save } from "@tauri-apps/plugin-dialog";
  import { readFile } from "@tauri-apps/plugin-fs";
  import { Button } from "$components/ui/button";
  import { Input } from "$components/ui/input";
  import { Label } from "$components/ui/label";
  import { Slider } from "$components/ui/slider";
  import { removeBackgroundAI, removeBackgroundColor } from "$lib/imageProcessor";
  import { browser } from '$app/environment';

  let inputImage = $state<string | null>(null);
  let processedImage = $state<string | null>(null);
  let processing = $state(false);
  let rawImageBuffer = $state<ArrayBuffer | null>(null);

  // Background color picking
  let selectedColor = $state("#ffffff");
  let tolerance = $state([50]);

  // Theme
  let isDarkMode = $state(false);

  onMount(() => {
    // Check initial system theme
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      isDarkMode = true;
    }

    // Explicit test hook
    if (window.location.search.includes('theme=light')) {
        isDarkMode = false;
    }
    if (window.location.search.includes('theme=dark')) {
        isDarkMode = true;
    }
    applyTheme();
  });

  $effect(() => {
    if (browser) {
        applyTheme();
    }
  });

  function applyTheme() {
    if (typeof document !== 'undefined') {
        if (isDarkMode) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
    }
  }

  function toggleTheme() {
    isDarkMode = !isDarkMode;
    // ensure reactivity triggers our effect, but we can also manually apply it if Svelte 5 runes have timing issues in tests
    applyTheme();
  }

  async function handleOpenImage() {
    const selected = await open({
      multiple: false,
      filters: [{
        name: 'Image',
        extensions: ['png', 'jpg', 'jpeg', 'webp']
      }]
    });

    if (Array.isArray(selected) || selected === null) {
      return; // Canceled or multiple selected (shouldn't happen)
    }

    try {
      const contents = await readFile(selected);
      rawImageBuffer = contents.buffer;

      const blob = new Blob([contents]);
      inputImage = URL.createObjectURL(blob);
      processedImage = null;
    } catch (e) {
      console.error("Failed to read image", e);
    }
  }

  async function handleRemoveAI() {
    if (!rawImageBuffer) return;
    processing = true;
    try {
      processedImage = await removeBackgroundAI(rawImageBuffer, "/u2netp.onnx");
    } catch (e) {
      console.error("Error removing background with AI", e);
    } finally {
      processing = false;
    }
  }

  async function handleRemoveColor() {
    if (!rawImageBuffer) return;
    processing = true;
    try {
      processedImage = await removeBackgroundColor(rawImageBuffer, selectedColor, tolerance[0]);
    } catch (e) {
      console.error("Error removing background color", e);
    } finally {
      processing = false;
    }
  }

  async function handleSaveImage() {
    if (!processedImage) return;

    const selected = await save({
      filters: [{
        name: 'Image',
        extensions: ['png', 'jpg', 'webp']
      }],
      defaultPath: "removed_background.png"
    });

    if (selected === null) return;

    try {
      const img = new Image();
      img.onload = async () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0);

          let mimeType = 'image/png';
          if (selected.toLowerCase().endsWith('.jpg') || selected.toLowerCase().endsWith('.jpeg')) {
              mimeType = 'image/jpeg';
              ctx.globalCompositeOperation = 'destination-over';
              ctx.fillStyle = 'white';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else if (selected.toLowerCase().endsWith('.webp')) {
              mimeType = 'image/webp';
          }

          const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mimeType));
          if (blob) {
              const arrayBuffer = await blob.arrayBuffer();
              const { writeFile } = await import('@tauri-apps/plugin-fs');
              await writeFile(selected, new Uint8Array(arrayBuffer));
          }
      };
      img.src = processedImage;

    } catch (e) {
      console.error("Failed to save image", e);
    }
  }
</script>

<main class="container py-8 max-w-5xl mx-auto space-y-8">
  <div class="flex justify-between items-center">
    <h1 class="text-3xl font-bold">Image Background Remover</h1>
    <Button variant="outline" on:click={toggleTheme}>
      Toggle Theme
    </Button>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
    <div class="space-y-4 flex flex-col">
      <div class="flex items-center justify-between">
        <h2 class="text-xl font-semibold">Input</h2>
        <Button on:click={handleOpenImage}>Open Image</Button>
      </div>

      <div class="flex-grow min-h-[300px] border-2 border-dashed rounded-lg flex items-center justify-center bg-muted overflow-hidden">
        {#if inputImage}
          <img src={inputImage} alt="Input" class="max-w-full max-h-[400px] object-contain" />
        {:else}
          <span class="text-muted-foreground">No image selected</span>
        {/if}
      </div>
    </div>

    <div class="space-y-4 flex flex-col">
      <div class="flex items-center justify-between">
        <h2 class="text-xl font-semibold">Preview</h2>
        <Button disabled={!processedImage} on:click={handleSaveImage}>Save Image</Button>
      </div>

      <div class="flex-grow min-h-[300px] border-2 border-dashed rounded-lg flex items-center justify-center bg-muted overflow-hidden"
           style="background-image: repeating-linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%, #ccc), repeating-linear-gradient(45deg, #ccc 25%, transparent 25%, transparent 75%, #ccc 75%, #ccc); background-size: 20px 20px; background-position: 0 0, 10px 10px;">
        {#if processing}
           <div class="animate-pulse text-xl font-semibold bg-white/80 p-4 rounded dark:bg-black/80">Processing...</div>
        {:else if processedImage}
          <img src={processedImage} alt="Output" class="max-w-full max-h-[400px] object-contain" />
        {:else}
          <span class="text-muted-foreground bg-background p-2 rounded">No processed image</span>
        {/if}
      </div>
    </div>
  </div>

  {#if rawImageBuffer}
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-card border rounded-lg">
      <div class="space-y-4 border-r pr-6">
        <h3 class="text-lg font-medium">AI Background Removal</h3>
        <p class="text-sm text-muted-foreground">Uses ONNX model to detect and remove the subject's background.</p>
        <Button class="w-full" on:click={handleRemoveAI} disabled={processing}>Remove Background (AI)</Button>
      </div>

      <div class="space-y-4 pl-6">
        <h3 class="text-lg font-medium">Color Background Removal</h3>
        <p class="text-sm text-muted-foreground">Removes a specific solid color background within a tolerance range.</p>

        <div class="flex items-center gap-4">
          <div class="grid gap-1.5 w-1/3">
            <Label for="color">Color</Label>
            <Input type="color" id="color" bind:value={selectedColor} class="h-10 cursor-pointer p-1" />
          </div>
          <div class="grid gap-1.5 flex-grow">
            <Label for="tolerance">Tolerance ({tolerance[0]})</Label>
            <Slider id="tolerance" bind:value={tolerance} max={255} step={1} type="single" />
          </div>
        </div>

        <Button class="w-full" on:click={handleRemoveColor} disabled={processing}>Remove Background (Color)</Button>
      </div>
    </div>
  {/if}
</main>
