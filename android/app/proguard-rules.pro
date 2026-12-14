# Keep kotlinx.serialization models
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.poralekha.app.data.model.**$$serializer { *; }
-keepclassmembers class com.poralekha.app.data.model.** {
    *** Companion;
}
-keepclasseswithmembers class com.poralekha.app.data.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.poralekha.app.data.remote.AuthSession** { *; }
-keepclassmembers class com.poralekha.app.data.remote.AuthSession {
    *** Companion;
}
