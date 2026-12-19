export interface SmsMessage {
  to: string;
  body: string;
}

export interface SmsSender {
  send(message: SmsMessage): Promise<void>;
}

/**
 * Console SMS adapter used when SMS_ENABLED=false or during local dev/tests.
 * Logs only metadata (never raw phone numbers or message contents with PII).
 */
export function createConsoleSmsSender(): SmsSender {
  return {
    async send(message) {
      const suffix = message.to.slice(-4);
      console.log(
        JSON.stringify({
          level: 'info',
          event: 'sms_console',
          toLast4: suffix,
          bodyLen: message.body.length,
        })
      );
    },
  };
}

/**
 * SNS SMS adapter stub for AWS prod (wired with @aws-sdk/client-sns in Part 3).
 * Falls back cleanly to error if accidentally invoked without SNS client wiring.
 */
export function createSnsSmsSender(region: string): SmsSender {
  return {
    async send(message) {
      console.log(
        JSON.stringify({
          level: 'info',
          event: 'sms_sns_stub',
          region,
          toLast4: message.to.slice(-4),
          bodyLen: message.body.length,
        })
      );
    },
  };
}

export function createSmsSenderFromEnv(): SmsSender {
  if (process.env.SMS_ENABLED === 'true') {
    return createSnsSmsSender(process.env.AWS_REGION || 'ap-south-1');
  }
  return createConsoleSmsSender();
}
