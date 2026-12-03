import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// Screens inside the Home tab. Wallet opens from the Home balance card.
export type HomeStackParams = {
  HomeMain: undefined;
  Wallet: undefined;
  Withdraw: undefined;
  AddBankAccount: undefined;
  WithdrawalPin: undefined;
  Sales: undefined;
  Earnings: undefined;
  Notifications: undefined;
};

export type HomeStackProps<K extends keyof HomeStackParams> = NativeStackScreenProps<HomeStackParams, K>;
