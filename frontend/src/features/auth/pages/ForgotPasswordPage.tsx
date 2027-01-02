import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { LogoMark } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { buildWaMeUrl } from '@/features/notifications/whatsappTemplates'
import { useShopWhatsApp } from '@/features/shop-contact/hooks'
import { toApiError } from '@/lib/api'
import { authApi } from '../api'
import { AuthBrandPanel } from '../components/AuthBrandPanel'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [step, setStep] = useState<'request' | 'reset'>('request')
  const [phone, setPhone] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [shopSendsCode, setShopSendsCode] = useState(false)
  const shopNumber = useShopWhatsApp()

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmed = phone.trim()
    if (!/^[6-9]\d{9}$/.test(trimmed)) {
      setError(t('auth.invalidIndianMobile'))
      return
    }
    setLoading(true)
    try {
      const res = await authApi.forgotPassword({ phone: trimmed })
      setResetToken(res.resetToken ?? '')
      setShopSendsCode(res.shopSendsCode ?? false)
      setInfoMessage(res.shopSendsCode ? null : res.message)
      setDevOtpHint(res.devOtp ?? null)
      setStep('reset')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(otp.trim())) {
      setError(t('auth.otpSixDigits'))
      return
    }
    if (
      newPassword.length < 8 ||
      newPassword.length > 64 ||
      !/^(?=.*[A-Za-z])(?=.*\d).+$/.test(newPassword)
    ) {
      setError(t('auth.passwordComplexity'))
      return
    }
    if (newPassword !== confirmPassword) {
      setError(t('auth.passwordsMismatch'))
      return
    }

    setLoading(true)
    try {
      const res = await authApi.resetPassword({
        phone: phone.trim(),
        otp: otp.trim(),
        resetToken,
        newPassword,
      })
      toast.success(res.message)
      navigate(`/login?phone=${encodeURIComponent(phone.trim())}`)
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center px-4 py-8">
      <div className="grid w-full grid-cols-1 items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <AuthBrandPanel />

        <div className="mx-auto flex w-full max-w-md flex-col justify-center">
          <Card className="p-1 shadow-[var(--shadow-floating)] sm:p-3">
            <CardHeader className="items-center text-center">
              <div className="bg-accent mb-1 flex size-18 items-center justify-center rounded-full">
                <LogoMark size="lg" decorative />
              </div>
              <CardTitle as="h1" className="font-organic flex items-center gap-2 text-2xl">
                <KeyRound className="size-5" aria-hidden />
                {t('auth.resetPasswordTitle')}
              </CardTitle>
              <CardDescription>
                {step === 'request' ? t('auth.forgotRequestDesc') : t('auth.forgotResetDesc')}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="bg-tomato-light text-tomato flex items-center gap-2 rounded-lg p-3 text-sm font-medium"
                >
                  <AlertCircle className="size-4 shrink-0" aria-hidden />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div className="bg-secondary/60 text-foreground flex items-start gap-2 rounded-lg p-3 text-xs">
                  <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                  <div>
                    <p>{infoMessage}</p>
                    {devOtpHint && (
                      <p className="text-muted-foreground mt-1 font-mono">
                        {t('auth.devOtpLabel')}: <strong>{devOtpHint}</strong>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {step === 'reset' && shopSendsCode && (
                <div
                  className="bg-secondary/60 space-y-2 rounded-lg p-3 text-sm"
                  data-testid="shop-sends-code"
                >
                  <p>{t('auth.shopSendsCode', { phone: phone.trim() })}</p>
                  {shopNumber && (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-11 w-full py-2 whitespace-normal"
                    >
                      <a
                        href={buildWaMeUrl(shopNumber, t('auth.askShopMessage'))}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle aria-hidden />
                        {t('auth.askShopButton')}
                      </a>
                    </Button>
                  )}
                </div>
              )}

              {step === 'request' ? (
                <form onSubmit={handleRequestReset} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-phone">{t('auth.mobileNumberLabel')}</Label>
                    <Input
                      id="forgot-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder={t('auth.mobilePlaceholder')}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="lg" className="w-full" loading={loading}>
                    {t('auth.sendVerificationCode')}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-otp">{t('auth.sixDigitCodeLabel')}</Label>
                    <Input
                      id="reset-otp"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder={t('auth.enterSixDigitCode')}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-new-password">{t('auth.newPasswordLabel')}</Label>
                    <div className="relative">
                      <Input
                        id="reset-new-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder={t('auth.newPasswordPlaceholder')}
                        className="pr-11"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                        className="touch-target text-muted-foreground hover:text-foreground absolute top-0 right-0 inline-flex items-center justify-center"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reset-confirm-password">
                      {t('auth.confirmNewPasswordLabel')}
                    </Label>
                    <Input
                      id="reset-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder={t('auth.reenterNewPassword')}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className=""
                      onClick={() => {
                        setStep('request')
                        setError(null)
                      }}
                    >
                      {t('common.back')}
                    </Button>
                    <Button type="submit" className="flex-1" loading={loading}>
                      {t('auth.resetPasswordTitle')}
                    </Button>
                  </div>
                </form>
              )}

              <p className="text-muted-foreground text-center text-sm">
                <Link
                  to="/login"
                  className="text-primary tap-area inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  {t('auth.backToLogin')}
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
