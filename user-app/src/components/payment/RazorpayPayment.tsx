/**
 * RazorpayPayment - Cross-platform Razorpay component
 * 
 * - Web: Uses Razorpay JS SDK directly
 * - Mobile: Uses WebView-based checkout
 */

import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  SafeAreaView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../styles/theme';

// Only import WebView on native platforms
let WebView: any = null;
if (Platform.OS !== 'web') {
  WebView = require('react-native-webview').WebView;
}

interface RazorpayPaymentProps {
  visible: boolean;
  onClose: () => void;
  onPaymentSuccess: (data: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  onPaymentError: (error: { code?: string; description: string }) => void;
  options: {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description?: string;
    order_id: string;
    prefill?: {
      name?: string;
      email?: string;
      contact?: string;
    };
    theme?: {
      color?: string;
    };
  };
}

// ============================================
// WEB IMPLEMENTATION
// ============================================

declare global {
  interface Window {
    Razorpay: any;
  }
}

function RazorpayWeb({
  visible,
  onClose,
  onPaymentSuccess,
  onPaymentError,
  options,
}: RazorpayPaymentProps) {
  const razorpayInitiated = useRef(false);

  useEffect(() => {
    if (!visible || razorpayInitiated.current) return;

    const loadRazorpayScript = (): Promise<boolean> => {
      return new Promise((resolve) => {
        if (window.Razorpay) {
          resolve(true);
          return;
        }

        const existingScript = document.querySelector('script[src*="razorpay"]');
        if (existingScript) {
          existingScript.addEventListener('load', () => resolve(true));
          return;
        }

        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
      });
    };

    const openRazorpay = async () => {
      razorpayInitiated.current = true;
      
      const loaded = await loadRazorpayScript();

      if (!loaded) {
        onPaymentError({ description: 'Failed to load Razorpay SDK' });
        onClose();
        razorpayInitiated.current = false;
        return;
      }

      const razorpayOptions = {
        key: options.key,
        amount: options.amount,
        currency: options.currency,
        name: options.name,
        description: options.description || 'Order Payment',
        order_id: options.order_id,
        prefill: options.prefill || {},
        theme: options.theme || { color: colors.primary },
        handler: (response: any) => {
          console.log('[RazorpayWeb] Payment successful:', response);
          razorpayInitiated.current = false;
          onPaymentSuccess({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            console.log('[RazorpayWeb] Modal dismissed');
            razorpayInitiated.current = false;
            onClose();
          },
          escape: true,
          backdropclose: false,
        },
      };

      try {
        const razorpay = new window.Razorpay(razorpayOptions);

        razorpay.on('payment.failed', (response: any) => {
          console.error('[RazorpayWeb] Payment failed:', response.error);
          razorpayInitiated.current = false;
          onPaymentError({
            code: response.error.code,
            description: response.error.description,
          });
        });

        razorpay.open();
      } catch (error: any) {
        console.error('[RazorpayWeb] Error opening Razorpay:', error);
        razorpayInitiated.current = false;
        onPaymentError({ description: error.message || 'Failed to open payment' });
        onClose();
      }
    };

    openRazorpay();

    return () => {
      razorpayInitiated.current = false;
    };
  }, [visible, options, onPaymentSuccess, onPaymentError, onClose]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.webOverlay}>
        <View style={styles.webLoadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Opening payment...</Text>
          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ============================================
// MOBILE (WEBVIEW) IMPLEMENTATION
// ============================================

function RazorpayMobile({
  visible,
  onClose,
  onPaymentSuccess,
  onPaymentError,
  options,
}: RazorpayPaymentProps) {
  const webViewRef = useRef<any>(null);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Payment</title>
      <style>
        body {
          margin: 0;
          padding: 20px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #f5f5f5;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          box-sizing: border-box;
        }
        .loading {
          text-align: center;
          color: #666;
        }
        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #f3f3f3;
          border-top: 3px solid ${options.theme?.color || colors.primary};
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 20px;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .error {
          color: #d32f2f;
          text-align: center;
          padding: 20px;
        }
        .retry-btn {
          background: ${options.theme?.color || colors.primary};
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          font-size: 16px;
          cursor: pointer;
          margin-top: 20px;
        }
      </style>
    </head>
    <body>
      <div class="loading" id="loading">
        <div class="loading-spinner"></div>
        <p>Loading payment gateway...</p>
      </div>
      <div class="error" id="error" style="display: none;">
        <p>Failed to load payment gateway</p>
        <button class="retry-btn" onclick="initPayment()">Retry</button>
      </div>

      <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      <script>
        function initPayment() {
          document.getElementById('loading').style.display = 'block';
          document.getElementById('error').style.display = 'none';

          try {
            var options = {
              key: '${options.key}',
              amount: ${options.amount},
              currency: '${options.currency}',
              name: '${options.name}',
              description: '${options.description || 'Order Payment'}',
              order_id: '${options.order_id}',
              prefill: {
                name: '${options.prefill?.name || ''}',
                email: '${options.prefill?.email || ''}',
                contact: '${options.prefill?.contact || ''}'
              },
              theme: {
                color: '${options.theme?.color || colors.primary}'
              },
              handler: function(response) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'success',
                  data: response
                }));
              },
              modal: {
                ondismiss: function() {
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    type: 'dismissed'
                  }));
                }
              }
            };

            var rzp = new Razorpay(options);
            
            rzp.on('payment.failed', function(response) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'error',
                data: {
                  code: response.error.code,
                  description: response.error.description,
                  reason: response.error.reason
                }
              }));
            });

            document.getElementById('loading').style.display = 'none';
            rzp.open();

          } catch (e) {
            document.getElementById('loading').style.display = 'none';
            document.getElementById('error').style.display = 'block';
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'error',
              data: {
                code: 'INIT_ERROR',
                description: e.message || 'Failed to initialize payment'
              }
            }));
          }
        }

        if (typeof Razorpay !== 'undefined') {
          initPayment();
        } else {
          setTimeout(function() {
            if (typeof Razorpay !== 'undefined') {
              initPayment();
            } else {
              document.getElementById('loading').style.display = 'none';
              document.getElementById('error').style.display = 'block';
            }
          }, 2000);
        }
      </script>
    </body>
    </html>
  `;

  const handleMessage = (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      if (message.type === 'success') {
        onPaymentSuccess({
          razorpay_payment_id: message.data.razorpay_payment_id,
          razorpay_order_id: message.data.razorpay_order_id,
          razorpay_signature: message.data.razorpay_signature,
        });
      } else if (message.type === 'error') {
        onPaymentError({
          code: message.data.code,
          description: message.data.description,
        });
      } else if (message.type === 'dismissed') {
        onClose();
      }
    } catch (e) {
      console.error('Error parsing WebView message:', e);
    }
  };

  if (!WebView) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payment</Text>
          <View style={styles.secureIndicator}>
            <Ionicons name="lock-closed" size={14} color={colors.green} />
            <Text style={styles.secureText}>Secure</Text>
          </View>
        </View>

        <WebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          style={styles.webview}
          onMessage={handleMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={styles.mobileLoadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading payment...</Text>
            </View>
          )}
          onError={(e: any) => {
            console.error('WebView error:', e);
            onPaymentError({
              description: 'Failed to load payment gateway',
            });
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

// ============================================
// MAIN COMPONENT - Platform Switch
// ============================================

export default function RazorpayPayment(props: RazorpayPaymentProps) {
  if (Platform.OS === 'web') {
    return <RazorpayWeb {...props} />;
  }
  return <RazorpayMobile {...props} />;
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  secureIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  secureText: {
    fontSize: 12,
    color: colors.green,
    fontWeight: '500',
  },
  webview: {
    flex: 1,
  },
  mobileLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textSecondary,
  },
  // Web-specific styles
  webOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  webLoadingContainer: {
    backgroundColor: colors.white,
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 250,
  },
  cancelButton: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  cancelButtonText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
});