export interface SmsMessage {
  to: string;
  body: string;
}

export interface SmsSender {
  send(message: SmsMessage): Promise<void>;
}

/**
 * Console SMS adapter used when SMS_ENABLED=false or during local dev.
 * SNS implementation is wired in Phase 2.
 */
export function createConsoleSmsSender(): SmsSender {
  return {
    async send(message) {
      console.log(`[sms:console] to=${message.to} len=${message.body.length}`);
    },
  };
}
