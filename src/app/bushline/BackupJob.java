package app.bushline;
import android.app.job.*;

/** Android starts this once a day or week, also when the app isn't open. */
public class BackupJob extends JobService {
  private volatile boolean stop;
  public boolean onStartJob(final JobParameters j){ stop=false; new Thread(new Runnable(){ public void run(){
      boolean before=Backup.prefs(BackupJob.this).contains("err"); String m=Backup.run(BackupJob.this,new Backup.Halt(){ public boolean now(){ return stop; }});
      if(m!=null&&!before) Backup.warn(BackupJob.this,m); // told once, not every day
      jobFinished(j,false); }},"backup").start(); return true; }
  public boolean onStopJob(JobParameters j){ stop=true; return true; }
}
