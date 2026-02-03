declare module 'react-native-razorpay' {
  interface RazorpayOptions {
    description: string;
    image?: string;
    currency: string;
    key: string;
    amount: number;
    name: string;
    order_id: string;
    prefill?: object;
    theme?: { color?: string };
  }
  interface Razorpay {
    open(options: RazorpayOptions): Promise<any>;
  }
  const RazorpayCheckout: Razorpay;
  export = RazorpayCheckout;
} 