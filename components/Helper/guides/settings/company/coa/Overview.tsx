import { GuideTypo } from "../../../../typography";

const Overview = () => {
  return (
    <GuideTypo.Wrapper>
      <GuideTypo.Lead>
        <span className="font-semibold">Company Settings → COA</span> sets the logo
        and company details printed on Certificates of Analysis. Purchase Orders and
        every other document keep using the Info and Images tabs.
      </GuideTypo.Lead>

      <GuideTypo.List>
        <GuideTypo.Item term="COA Logo">
          replaces the company logo on certificates. Without one, the company logo
          prints. It saves as soon as it uploads.
        </GuideTypo.Item>
        <GuideTypo.Item term="Company and address">
          print in the certificate footer. Leave every field blank to use the
          company info. Once any field is filled in, only these details print and
          blank ones are left off.
        </GuideTypo.Item>
      </GuideTypo.List>

      <GuideTypo.Note>
        Changes apply to certificates generated from now on. Certificates already
        filed under an item are not updated.
      </GuideTypo.Note>
    </GuideTypo.Wrapper>
  );
};

export default Overview;
