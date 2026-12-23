"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Download, Loader2, Info } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import { Input } from "@/src/components/ui/input"
import { useDownload } from "@/src/hooks/use-download"
import { useDownloadProgress } from "@/src/hooks/use-download-progress"
import { useAudioDownload } from "@/src/hooks/use-audio-download"
import { AudioInfoPreview } from "./AudioInfoPreview"
import { QualitySelector } from "./QualitySelector"
import { AudioFormatSelector } from "./AudioFormatSelector"
import { DownloadProgress, stageLabel } from "./DownloadProgress"
import { DownloadSuccess } from "./DownloadSuccess"
import { AlreadyInLibrary } from "./AlreadyInLibrary"
import { DownloadError } from "./DownloadError"
import { heroInputClass, heroLabelClass, primaryActionClass, cancelActionClass } from "@/src/components/features/shared/hero-field"
import { isPlaylistUrl } from "@/src/lib/utils/download-helpers"
import { isValidContentUrl, sanitizeYouTubeUrl } from "@/src/lib/validators"
import { DEFAULT_QUALITY, DEFAULT_AUDIO_FORMAT } from "@/src/constants/audio"
import { FORM_LABELS, BUTTON_LABELS, DOWNLOAD_MESSAGES, TOAST_MESSAGES } from "@/src/constants/messages"
import { useToast } from "@/src/hooks/use-toast"
import type { AudioInfoResponse, DownloadStatus, BackendStatus } from "@/src/types/api"

interface AudioDownloadFormProps {
  backendStatus: BackendStatus
  // Opens the library tab searching for the given text
  onOpenLibrary?: (query: string) => void
}

export default function AudioDownloadForm({ backendStatus, onOpenLibrary }: AudioDownloadFormProps) {
  const [url, setUrl] = useState("")
  const [quality, setQuality] = useState(DEFAULT_QUALITY)
  const [format, setFormat] = useState<string>(DEFAULT_AUDIO_FORMAT)
  const [status, setStatus] = useState<DownloadStatus>("idle")
  const [audioInfo, setAudioInfo] = useState<AudioInfoResponse | null>(null)
  const [resultQuality, setResultQuality] = useState<string | null>(null)
  const [resultFormat, setResultFormat] = useState<string | null>(null)
  const { toast } = useToast()

  const { isLoading, error, getAudioInfo, clearError } = useDownload()
  const { 
    isLoading: isProgressLoading, 
    progress, 
    status: progressStatus, 
    message: progressMessage, 
    error: progressError, 
    producedFiles,
    downloadId,
    fileDownloaded,
    reused,
    startDownload: startProgressDownload, 
    cancelDownload,
    resetProgressState,
    clearError: clearProgressError 
  } = useDownloadProgress()

  const {
    isPlaylistPolling,
    overrideFiles,
    overrideJobId,
    handlePlaylistDownload,
    resetPlaylistState,
  } = useAudioDownload()

  // Editing the URL resets stale errors and preview. It must depend on the URL only: also depending on
  // the errors made this effect wipe a failed job's message the moment it appeared (nothing was shown).
  useEffect(() => {
    clearError()
    clearProgressError()
    setAudioInfo(null)
  }, [url, clearError, clearProgressError])

  useEffect(() => {
    if ((progressStatus === 'success' || progressStatus === 'ready') && status !== 'success') {
      console.log('[AUDIO-FORM] Setting status to success from progressStatus:', progressStatus)
      setStatus('success')
    }
  }, [progressStatus, status])

  const validateUrl = (u: string): boolean => {
    try {
      return isValidContentUrl(u)
    } catch {
      return false
    }
  }

  const handleGetInfo = async () => {
    if (!url.trim()) return
    
    const { sanitized, wasModified, warning } = sanitizeYouTubeUrl(url)
    if (wasModified) {
      setUrl(sanitized)
      toast({
        title: TOAST_MESSAGES.URL_SANITIZED.title,
        description: warning || TOAST_MESSAGES.URL_SANITIZED.description,
        variant: "default",
      })
    }
    const finalUrl = sanitized
    
    if (!validateUrl(finalUrl)) { 
      setStatus("error")
      return 
    }
    
    setStatus("info-loading")
    
    if (isPlaylistUrl(finalUrl)) { 
      setStatus("idle")
      return 
    }
    
    const info = await getAudioInfo(finalUrl)
    if (info && info.success) { 
      setAudioInfo(info)
      setStatus("idle") 
    } else { 
      setStatus("error") 
    }
  }

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!url.trim()) { 
      setStatus("error")
      return 
    }
    
    // Sanitize YouTube URLs
    const { sanitized, wasModified, warning } = sanitizeYouTubeUrl(url)
    if (wasModified) {
      setUrl(sanitized)
      toast({
        title: TOAST_MESSAGES.URL_SANITIZED.title,
        description: warning || TOAST_MESSAGES.URL_SANITIZED.description,
        variant: "default",
      })
    }
    const finalUrl = sanitized
    
    if (!validateUrl(finalUrl)) { 
      setStatus("error")
      return 
    }
    
    setStatus("loading")
    
    resetPlaylistState()
    resetProgressState()
    
    setResultQuality(quality)
    setResultFormat(format)

    if (isPlaylistUrl(finalUrl)) {
      try {
        await handlePlaylistDownload(finalUrl, quality, format)
        setStatus('success')
      } catch (err) {
        console.error('Playlist download error', err)
        setStatus('error')
      }
    } else {
      const started = await startProgressDownload(finalUrl, quality, format)
      if (!started) { 
        setStatus("error") 
      } else { 
        setStatus("loading") 
      }
    }
  }

  const handleCleanup = () => {
    setStatus('idle')
    setUrl('')
    setAudioInfo(null)
    setResultQuality(null)
    setResultFormat(null)
    
    resetPlaylistState()
    resetProgressState()
    
    clearError()
    clearProgressError()
  }

  const getErrorMessage = (): string | null => {
    if (progressError) return progressError
    if (error) return error
    if (!validateUrl(url) && url) {
      return "URL no soportada. Usa enlaces válidos de Spotify o YouTube."
    }
    // Solo mostrar error si realmente falló, no si está en success/ready
    if (status === "error" && progressStatus !== 'success' && progressStatus !== 'ready') {
      return "Fallo en el job o descarga."
    }
    return null
  }

  const isDownloading = isLoading || 
                        isProgressLoading || 
                        isPlaylistPolling || 
                        progressStatus === 'queued' || 
                        progressStatus === 'running'

  const showProgress = isProgressLoading || 
                       isPlaylistPolling || 
                       progressStatus === 'queued' || 
                       progressStatus === 'running'

  const hasError = status === "error" || 
                   progressStatus === 'failed' || 
                   error || 
                   progressError

  const files = overrideFiles.length > 0 ? overrideFiles : producedFiles
  const jobId = overrideJobId || downloadId

  return (
    <div className="relative">
      <form onSubmit={handleDownload} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="url" className={heroLabelClass}>
            {FORM_LABELS.URL_INPUT.AUDIO}
          </label>
          <div className="relative">
            <Input
              id="url"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(url && !validateUrl(url))}
              placeholder={FORM_LABELS.URL_INPUT.PLACEHOLDER_AUDIO}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isLoading || status === "info-loading"}
              className={heroInputClass}
            />
            {url && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleGetInfo}
                aria-label="Ver información de la canción o video"
                title="Ver información"
                disabled={status === "info-loading" || isLoading}
                className="absolute right-2 top-2 h-10 min-w-10 rounded-xl px-3 text-foreground hover:bg-raised hover:text-mode md:top-3"
              >
                {status === "info-loading" ? (
                  <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                ) : (
                  <Info aria-hidden="true" className="w-4 h-4" />
                )}
              </Button>
            )}
          </div>
        </div>

        <AudioInfoPreview audioInfo={audioInfo} loading={status === "info-loading"} />

        <div className="grid gap-5 sm:grid-cols-2">
          <AudioFormatSelector
            value={format}
            onChange={setFormat}
            disabled={isLoading}
          />

          <QualitySelector
            value={quality}
            format={format}
            onChange={setQuality}
            disabled={isLoading}
          />
        </div>

        <Button
          type="submit"
          disabled={isDownloading || backendStatus !== "connected"}
          className={primaryActionClass}
          size="lg"
        >
          {isDownloading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              {stageLabel(progressStatus, isPlaylistPolling)}
            </>
          ) : (
            <>
              <Download className="w-5 h-5 mr-2" />
              {BUTTON_LABELS.DOWNLOAD_NOW}
            </>
          )}
        </Button>
        
        {/* Botón de cancelar durante descarga */}
        {isProgressLoading && (
          <Button
            type="button"
            variant="outline"
            onClick={cancelDownload}
            className={cancelActionClass}
          >
            Cancelar Descarga
          </Button>
        )}
      </form>

      {/* Progress Bar */}
      {showProgress && (
        <DownloadProgress
          isPlaylistPolling={isPlaylistPolling}
          progressStatus={progressStatus}
        />
      )}

      {/* Success */}
      {status === "success" && files.length > 0 && reused && overrideFiles.length === 0 && onOpenLibrary && (
        <AlreadyInLibrary
          files={files}
          jobId={jobId}
          onOpenLibrary={onOpenLibrary}
          onClean={handleCleanup}
        />
      )}
      {status === "success" && files.length > 0 && !(reused && overrideFiles.length === 0 && onOpenLibrary) && (
        <DownloadSuccess
          files={files}
          jobId={jobId}
          quality={resultQuality ?? quality}
          format={resultFormat ?? format}
          audioInfo={audioInfo}
          fileDownloaded={fileDownloaded}
          onClean={handleCleanup}
        />
      )}

      {/* Error */}
      {hasError && (
        <DownloadError
          error={getErrorMessage()}
          onClose={handleCleanup}
        />
      )}
    </div>
  )
}
