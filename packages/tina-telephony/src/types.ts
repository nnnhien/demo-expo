import {
  PermissionResponse,
  PermissionStatus,
  NativeModule,
} from 'expo-modules-core';

export {
  PermissionResponse,
  PermissionStatus,
};

// SIM interface
export type SimInfo<T = any> = {
	carrierName: string;
	displayName: string;
	number: string;
	countryIso: string;
	simSlotIndex: number;
	subscriptionId: number;
}

// SMS interface
export type SendSmsOptions = {
  subscriptionId?: number;
}
export type SendSmsData = {
  phone: string;
  message: string;
  subscriptionId: number;
}

// 
export type TinaResultType<T = any> = {
  success: boolean;
  error: string | null;
  data: T | null;
};

export declare class TinaTelephonyNativeModule extends NativeModule {
	readonly getSimInfo: () => Promise<TinaResultType<SimInfo[]>>;
	readonly sendSms: (
		phone: string,
		message: string,
		options?: SendSmsOptions
	) => Promise<TinaResultType<SendSmsData>>;

	readonly getSimPermissionsAsync: () => Promise<PermissionResponse>;
	readonly requestSimPermissionsAsync: () => Promise<PermissionResponse>;
	readonly getSmsPermissionsAsync: () => Promise<PermissionResponse>;
	readonly requestSmsPermissionsAsync: () => Promise<PermissionResponse>;
}