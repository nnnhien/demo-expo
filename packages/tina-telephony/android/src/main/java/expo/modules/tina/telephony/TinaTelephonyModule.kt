package expo.modules.tina.telephony

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import android.telephony.SubscriptionInfo
import android.telephony.SubscriptionManager
import android.util.Log
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TinaTelephonyModule : Module() {
	private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.AppContextLost()
	
	private val permissionsManager: Permissions
		get() = appContext.permissions ?: throw Exceptions.PermissionsModuleNotFound()
	
  override fun definition() = ModuleDefinition {
    Name("TinaTelephony")

		AsyncFunction("requestSimPermissionsAsync") { promise: Promise ->
			Permissions.askForPermissionsWithPermissionsManager(
				permissionsManager,
				promise,
				Manifest.permission.READ_PHONE_STATE
			)
		}

		AsyncFunction("requestSmsPermissionsAsync") { promise: Promise ->
			Permissions.askForPermissionsWithPermissionsManager(
				permissionsManager,
				promise,
				Manifest.permission.SEND_SMS
			)
		}

		AsyncFunction("getSimPermissionsAsync") { promise: Promise ->
			Permissions.getPermissionsWithPermissionsManager(
				permissionsManager,
				promise,
				Manifest.permission.READ_PHONE_STATE
			)
		}

		AsyncFunction("getSmsPermissionsAsync") { promise: Promise ->
			Permissions.getPermissionsWithPermissionsManager(
				permissionsManager,
				promise,
				Manifest.permission.SEND_SMS
			)
		}
		
		AsyncFunction("getSimInfo") {
			if (!permissionsManager.hasGrantedPermissions(Manifest.permission.READ_PHONE_STATE)) {
				throw Exceptions.MissingPermissions(Manifest.permission.READ_PHONE_STATE)
			}
			return@AsyncFunction try {
				val subManager = context.getSystemService(SubscriptionManager::class.java)
				val activeSubs = subManager?.activeSubscriptionInfoList ?: emptyList<SubscriptionInfo>()
				
				mapOf(
					"success" to true,
					"error" to null,
					"data" to activeSubs.map { info ->
						mapOf(
							"carrierName" to (info.carrierName?.toString() ?: ""),
							"displayName" to (info.displayName?.toString() ?: ""),
							"number" to (info.number?.toString() ?: ""),
							"countryIso" to (info.countryIso ?: ""),
							"simSlotIndex" to info.simSlotIndex,
							"subscriptionId" to info.subscriptionId
						)
					}
				)
			} catch (e: Exception) {
				Log.e("TinaTelephony", "Error while getting SIM info", e)
				mapOf(
					"success" to false,
					"error" to "Failed to get SIM info: ${e.message}",
					"data" to emptyList<Map<String, Any>>()
				)
			}
		}
		
    AsyncFunction("sendSms") { phone: String, message: String, options: Map<String, Any?>? ->
			if (!permissionsManager.hasGrantedPermissions(Manifest.permission.SEND_SMS)) {
				throw Exceptions.MissingPermissions(Manifest.permission.SEND_SMS)
			}
			return@AsyncFunction try {
				val subId = (options?.get("subscriptionId") as? Int) ?: -1
				val smsManager = getSmsManager(subId)
				smsManager.sendTextMessage(phone, null, message, null, null)
				
				mapOf(
					"success" to true,
					"error" to null,
					"data" to mapOf(
						"phone" to phone,
						"message" to message,
						"subscriptionId" to subId
					)
				)
			} catch (e: Exception) {
				Log.e("TinaTelephony", "Error sending SMS", e)
				mapOf(
					"success" to false,
					"error" to "Failed to send SMS: ${e.message}",
					"data" to null
				)
			}
		}
  }
	
	private fun getSmsManager(subId: Int): SmsManager {
		return if (subId >= 0) {
			val smsMan = context?.getSystemService(SmsManager::class.java)
			
			when {
				// Android 12+ (API 31+): dùng API mới qua system service
				Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && smsMan != null -> {
					smsMan.createForSubscriptionId(subId)
				}
				
				// Android 5.1+ (API 22+): fallback vào API cũ
				Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1 -> {
					SmsManager.getSmsManagerForSubscriptionId(subId)
				}
				
				// Android 5.0 trở xuống
				else -> {
					SmsManager.getDefault()
				}
			}
		} else {
			SmsManager.getDefault()
		}
	}
}
