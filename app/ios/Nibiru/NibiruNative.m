// Expune clasa Swift NibiruNative către React Native (merge prin stratul de interop al New Architecture).
#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NibiruNative, NSObject)

RCT_EXTERN_METHOD(liveActivity:(NSString *)json)
RCT_EXTERN_METHOD(haptic:(NSString *)kind)

@end
