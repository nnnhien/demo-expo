import { createPermissionHook, PermissionResponse } from 'expo-modules-core';
import { requireNativeModule } from 'expo';
import { TinaTelephonyNativeModule, TinaResultType, SimInfo, SendSmsOptions, SendSmsData } from "./types";

// This call loads the native module object from the JSI.
const TnTelephony = requireNativeModule<TinaTelephonyNativeModule>("TinaTelephony");

// SIM
async function getSimPermissionsAsync(): Promise<PermissionResponse> {
  return TnTelephony.getSimPermissionsAsync();
}
async function requestSimPermissionsAsync(): Promise<PermissionResponse> {
  return TnTelephony.requestSimPermissionsAsync();
}
export const useSimPermissions = createPermissionHook({
  getMethod: getSimPermissionsAsync,
  requestMethod: requestSimPermissionsAsync,
});
async function getSimInfo(): Promise<TinaResultType<SimInfo[]>> {
  return TnTelephony.getSimInfo();
}

// SMS
async function getSmsPermissionsAsync(): Promise<PermissionResponse> {
  return TnTelephony.getSmsPermissionsAsync();
}
async function requestSmsPermissionsAsync(): Promise<PermissionResponse> {
  return TnTelephony.requestSmsPermissionsAsync();
}
export const useSmsPermissions = createPermissionHook({
  getMethod: getSmsPermissionsAsync,
  requestMethod: requestSmsPermissionsAsync,
});
async function sendSms(
		phone: string,
		message: string,
		options?: SendSmsOptions
	): Promise<TinaResultType<SendSmsData>> {
  return TnTelephony.sendSms(phone, message, options);
}

// Type
export * from "./types";

/**
 * @hidden
 */
export const TinaTelephony = {
  requestSimPermissionsAsync,
  requestSmsPermissionsAsync,
  getSimPermissionsAsync,
  getSmsPermissionsAsync,
  sendSms,
  getSimInfo,
};
