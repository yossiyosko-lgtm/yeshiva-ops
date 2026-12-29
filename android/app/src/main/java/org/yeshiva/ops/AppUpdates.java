package org.yeshiva.ops;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.InputType;
import android.widget.*;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

@CapacitorPlugin(name="AppUpdates")
public class AppUpdates extends Plugin {
    private final AtomicBoolean running = new AtomicBoolean();
    private SharedPreferences prefs;
    private String base() { return prefs.getString("source",""); }
    private boolean active() { return !getActivity().isFinishing() && !getActivity().isDestroyed(); }
    private void ui(Runnable action) {
        getActivity().runOnUiThread(() -> { if(active()) action.run(); });
    }
    private void message(String text) { ui(()->Toast.makeText(getActivity(),text,Toast.LENGTH_LONG).show()); }
    @Override public void load() {
        prefs=getContext().getSharedPreferences("release",Context.MODE_PRIVATE);
        ui(()->link(getActivity().getIntent()));
    }
    @Override protected void handleOnNewIntent(Intent i) { ui(()->link(i)); }
    @Override protected void handleOnResume() {
        if(!base().isEmpty() && System.currentTimeMillis()-prefs.getLong("checked",0)>21600000L) check(false);
    }
    private void link(Intent intent) {
        Uri u=intent.getData();
        if(u==null||!"yeshivaops".equals(u.getScheme())||!"updates".equals(u.getHost()))return;
        String source=u.getQueryParameter("source");
        if(source!=null)configure(source);
    }
    private void configure(String source) {
        try{
            URI url=new URI(source.trim()).normalize();
            if(!"https".equals(url.getScheme())||url.getHost()==null||url.getUserInfo()!=null||
                url.getQuery()!=null||url.getFragment()!=null)throw new Exception();
            String path=url.toASCIIString();
            String site=path.endsWith("/")?path:path+"/";
            new AlertDialog.Builder(getActivity()).setTitle("חיבור לעדכוני הישיבה")
                .setMessage("לאשר רק אם זהו האתר הרשמי שקיבלת מהישיבה. האפליקציה תבדוק ותוריד עדכונים בפתיחה.\n"+site)
                .setPositiveButton("חיבור",(d,w)->{if(!running.get()){prefs.edit().putString("source",site).putLong("checked",0).apply();check(true);}else message("בדיקה כבר מתבצעת");})
                .setNegativeButton("ביטול",null).show();
        }catch(Exception e){message("יש להזין כתובת HTTPS של אתר הישיבה");}
    }
    private void address(){
        EditText field=new EditText(getActivity());
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
        field.setText(base());field.setHint("https://…/");
        new AlertDialog.Builder(getActivity()).setTitle("כתובת אתר הישיבה").setView(field)
            .setPositiveButton("המשך",(d,w)->configure(field.getText().toString())).setNegativeButton("ביטול",null).show();
    }
    @PluginMethod public void panel(PluginCall call){
        ui(()->{
            String[] options={"בדיקת עדכון עכשיו","הורדה ידנית בדפדפן","הגדרת כתובת עדכונים","עזרה בהתקנה ובמכשירי Samsung"};
            new AlertDialog.Builder(getActivity()).setTitle("עדכוני אפליקציה").setItems(options,(d,n)->{
                if(n==3)help();
                else if(n==2||base().isEmpty())address();
                else if(n==0)check(true);
                else try{getActivity().startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(base()+"android/Yeshiva-Ops.apk")));}catch(Exception e){message("יש לפתוח את אתר הישיבה בדפדפן");}
            }).show();
        });
        call.resolve();
    }
    private void help(){
        new AlertDialog.Builder(getActivity()).setTitle("הרשאת התקנה")
            .setMessage("יש לאשר התקנה רק ממקור מהימן. בסמסונג, חסימה אוטומטית בהגדרות אבטחה ופרטיות עשויה למנוע התקנה. אם המכשיר מנוהל, פנו למנהל. אין לעקוף אזהרת סיכון. אחרי אישור המקור חזרו לבדיקת עדכון. אין להסיר את הגרסה הקיימת.")
            .setPositiveButton("הגדרות המקור",(d,w)->{
                try{getActivity().startActivity(Build.VERSION.SDK_INT>=26?new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getContext().getPackageName())):new Intent(Settings.ACTION_SECURITY_SETTINGS));}
                catch(Exception e){message("פתחו הגדרות אבטחה ופרטיות");}
            }).setNegativeButton("סגירה",null).show();
    }
    private byte[] download(String path,OutputStream out,int limit)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)new URL(path).openConnection();
        c.setConnectTimeout(12000);c.setReadTimeout(30000);c.setUseCaches(false);c.setInstanceFollowRedirects(false);
        try{
            if(c.getResponseCode()!=200)throw new IOException();
            MessageDigest digest=MessageDigest.getInstance("SHA-256");
            try(InputStream in=c.getInputStream()){
                byte[] buf=new byte[32768];int total=0,n;
                while((n=in.read(buf))!=-1){
                    if((total+=n)>limit)throw new IOException();
                    digest.update(buf,0,n);out.write(buf,0,n);
                }
            }
            return digest.digest();
        }finally{c.disconnect();}
    }
    @SuppressWarnings("deprecation")
    private void check(boolean manual){
        if(!running.compareAndSet(false,true)){if(manual)message("בדיקה כבר מתבצעת");return;}
        if(manual)message("בודק עדכונים…");
        String site=base()+"android/";
        new Thread(()->{
            try{
                ByteArrayOutputStream data=new ByteArrayOutputStream();
                download(site+"release.json?t="+System.currentTimeMillis(),data,8192);
                JSONObject meta=new JSONObject(data.toString("UTF-8"));
                PackageManager pm=getContext().getPackageManager();
                PackageInfo self=pm.getPackageInfo(getContext().getPackageName(),PackageManager.GET_SIGNATURES);
                int version=meta.getInt("versionCode");
                if(version<=self.versionCode){
                    prefs.edit().putLong("checked",System.currentTimeMillis()).apply();
                    if(manual)message("האפליקציה מעודכנת · "+self.versionName);
                    return;
                }
                File apk=new File(getContext().getCacheDir(),"ops-"+version+".apk");
                byte[] hash;
                try(FileOutputStream out=new FileOutputStream(apk)){hash=download(site+"Yeshiva-Ops.apk",out,100000000);}
                StringBuilder hex=new StringBuilder();
                for(byte v:hash)hex.append(String.format("%02x",v&255));
                PackageInfo next=pm.getPackageArchiveInfo(apk.getPath(),PackageManager.GET_SIGNATURES);
                if(!hex.toString().equalsIgnoreCase(meta.getString("sha256"))||next==null||
                    !self.packageName.equals(next.packageName)||next.versionCode!=version||
                    self.signatures==null||self.signatures.length==0||!Arrays.equals(self.signatures,next.signatures)){
                    apk.delete();throw new SecurityException();
                }
                prefs.edit().putLong("checked",System.currentTimeMillis()).apply();
                ui(()->new AlertDialog.Builder(getActivity()).setTitle("עדכון מוכן להתקנה")
                    .setMessage("גרסה "+next.versionName+" · שמרו שינויים פתוחים לפני ההתקנה.")
                    .setPositiveButton("התקנה",(d,w)->install(apk)).setNegativeButton("אחר כך",null).show());
            }catch(SecurityException e){message("אימות העדכון נכשל. אין להתקין את הקובץ.");}
            catch(Exception e){if(manual)message("העדכון לא זמין. בדקו את כתובת האתר או נסו הורדה ידנית.");}
            finally{running.set(false);}
        }).start();
    }
    private void install(File apk){
        try{
            if(Build.VERSION.SDK_INT>=26&&!getContext().getPackageManager().canRequestPackageInstalls()){help();return;}
            Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",apk);
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }catch(Exception e){help();}
    }
}
